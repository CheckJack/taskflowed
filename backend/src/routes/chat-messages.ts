import express, { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getIoInstance } from '../utils/socket';
import { emitChatMessage, emitChatMessagesRead, emitChatMessagesDeleted } from '../services/realtime';
import { logger } from '../utils/logger';

// Configure multer for chat media uploads
const uploadDir = process.env.UPLOAD_DIR || './uploads';
const chatMediaDir = path.join(uploadDir, 'chat-media');
if (!fs.existsSync(chatMediaDir)) {
  fs.mkdirSync(chatMediaDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, chatMediaDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
  },
});

const router = express.Router();

// Get all chat messages (with optional channel_id and recipient_id filters)
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { channel_id, recipient_id, thread_id, limit = 100, offset = 0 } = req.query;
    const userId = req.user!.userId;
    
    let query = `SELECT * FROM public.chat_messages WHERE 1=1`;
    const params: any[] = [];
    let paramCount = 0;

    if (channel_id) {
      paramCount++;
      query += ` AND channel_id = $${paramCount}`;
      params.push(channel_id);
    }

    if (recipient_id) {
      paramCount++;
      query += ` AND ((user_id = $${paramCount} AND recipient_id = $${++paramCount}) OR (user_id = $${paramCount} AND recipient_id = $${paramCount - 1}))`;
      params.push(userId, recipient_id);
    }

    if (thread_id) {
      paramCount++;
      query += ` AND (thread_id = $${paramCount} OR id = $${paramCount})`;
      params.push(thread_id);
    } else {
      // Only show top-level messages (no parent) if not viewing a thread
      query += ` AND parent_message_id IS NULL`;
    }

    query += ` ORDER BY is_pinned DESC, created_at ASC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    params.push(parseInt(limit as string), parseInt(offset as string));

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Get chat messages error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create a new chat message
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { content, media_url, media_type, channel_id, recipient_id, parent_message_id, forwarded_from_id } = req.body;

    if (!content && !media_url) {
      return res.status(400).json({ error: 'Either content or media_url is required' });
    }

    // Determine channel_id - use default if not provided
    let finalChannelId = channel_id || '00000000-0000-0000-0000-000000000001';
    
    // If it's a direct message, ensure recipient_id is set
    if (recipient_id && !channel_id) {
      finalChannelId = null; // DMs don't have a channel
    }

    // If replying to a message, get the thread_id
    let threadId = null;
    if (parent_message_id) {
      const parentResult = await pool.query(
        'SELECT thread_id, id FROM public.chat_messages WHERE id = $1',
        [parent_message_id]
      );
      if (parentResult.rows.length > 0) {
        threadId = parentResult.rows[0].thread_id || parentResult.rows[0].id;
      }
    }

    // Create read_by array with the user who sent the message
    const result = await pool.query(
      `INSERT INTO public.chat_messages (
        user_id, content, media_url, media_type, read_by, created_at,
        channel_id, recipient_id, parent_message_id, thread_id,
        forwarded_from_id, is_forwarded, reactions
      )
       VALUES ($1, $2, $3, $4, $5, NOW(), $6, $7, $8, $9, $10, $11, '{}'::JSONB)
       RETURNING *`,
      [
        userId, 
        content || null, 
        media_url || null, 
        media_type || null, 
        [userId],
        finalChannelId,
        recipient_id || null,
        parent_message_id || null,
        threadId,
        forwarded_from_id || null,
        !!forwarded_from_id
      ]
    );

    const message = result.rows[0];

    // Emit to all connected clients via socket.io
    const io = getIoInstance();
    if (io) {
      emitChatMessage(io, message);
    }

    // Log activity (non-blocking - don't fail if this fails)
    pool.query(
      `INSERT INTO public.activity_logs (user_id, action, entity_type, entity_name, created_at)
       VALUES ($1, 'sent', 'message', 'chat message', NOW())`,
      [userId]
    ).catch(err => {
      logger.error('Failed to log chat message activity:', err);
    });

    res.status(201).json(message);
  } catch (error: any) {
    logger.error('Create chat message error:', { error: (error as any).message, stack: (error as any).stack });
    logger.error('Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      stack: error.stack
    });
    res.status(500).json({ 
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// Mark messages as read
router.put('/mark-read', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { message_ids } = req.body;

    if (!message_ids || !Array.isArray(message_ids) || message_ids.length === 0) {
      return res.status(400).json({ error: 'message_ids array is required' });
    }

    // Update each message to add user to read_by array
    const updatePromises = message_ids.map(async (messageId: string) => {
      // First get the current read_by array
      const currentResult = await pool.query(
        'SELECT read_by FROM public.chat_messages WHERE id = $1',
        [messageId]
      );

      if (currentResult.rows.length === 0) {
        return null;
      }

      const currentReadBy = currentResult.rows[0].read_by || [];
      
      // Only update if user is not already in read_by
      if (!currentReadBy.includes(userId)) {
        const newReadBy = [...currentReadBy, userId];
        await pool.query(
          'UPDATE public.chat_messages SET read_by = $1 WHERE id = $2',
          [newReadBy, messageId]
        );
      }

      return messageId;
    });

    await Promise.all(updatePromises);

    // Emit update via socket.io
    const io = getIoInstance();
    if (io) {
      emitChatMessagesRead(io, { user_id: userId, message_ids });
    }

    res.json({ message: 'Messages marked as read' });
  } catch (error) {
    logger.error('Mark messages read error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload chat media
router.post('/upload', authenticate, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Use relative URL that will be served by Express static middleware
    const mediaUrl = `/uploads/chat-media/${file.filename}`;
    // For local development, construct full URL; in production, use environment variable
    const baseUrl = process.env.API_URL || `${req.protocol}://${req.get('host')}`;
    const fullUrl = `${baseUrl}${mediaUrl}`;

    // Create message with media
    const result = await pool.query(
      `INSERT INTO public.chat_messages (user_id, media_url, media_type, read_by, created_at)
       VALUES ($1, $2, $3, $4, NOW())
       RETURNING *`,
      [userId, fullUrl, file.mimetype, [userId]]
    );

    const message = result.rows[0];

    // Emit to all connected clients
    const io = getIoInstance();
    if (io) {
      emitChatMessage(io, message);
    }

    res.status(201).json(message);
  } catch (error) {
    logger.error('Upload chat media error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete all chat messages
router.delete('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await pool.query('DELETE FROM public.chat_messages');

    // Emit to all connected clients
    const io = getIoInstance();
    if (io) {
      emitChatMessagesDeleted(io);
    }

    res.json({ message: 'All messages deleted' });
  } catch (error) {
    logger.error('Delete chat messages error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Edit a message
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const messageId = req.params.id;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    // Check if user owns the message
    const checkResult = await pool.query(
      'SELECT user_id FROM public.chat_messages WHERE id = $1',
      [messageId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    if (checkResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'You can only edit your own messages' });
    }

    const result = await pool.query(
      `UPDATE public.chat_messages 
       SET content = $1, is_edited = TRUE, edited_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [content, messageId]
    );

    const message = result.rows[0];

    // Emit update via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:message-updated', message);
    }

    res.json(message);
  } catch (error) {
    logger.error('Edit message error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add or remove reaction
router.post('/:id/reactions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const messageId = req.params.id;
    const { emoji } = req.body;

    if (!emoji) {
      return res.status(400).json({ error: 'Emoji is required' });
    }

    // Get current reactions
    const currentResult = await pool.query(
      'SELECT reactions FROM public.chat_messages WHERE id = $1',
      [messageId]
    );

    if (currentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    const currentReactions = currentResult.rows[0].reactions || {};
    const emojiKey = emoji as string;
    const currentUsers = currentReactions[emojiKey] || [];

    // Toggle reaction
    let newUsers: string[];
    if (currentUsers.includes(userId)) {
      newUsers = currentUsers.filter((id: string) => id !== userId);
    } else {
      newUsers = [...currentUsers, userId];
    }

    // Update reactions
    const newReactions = { ...currentReactions };
    if (newUsers.length === 0) {
      delete newReactions[emojiKey];
    } else {
      newReactions[emojiKey] = newUsers;
    }

    const result = await pool.query(
      `UPDATE public.chat_messages 
       SET reactions = $1
       WHERE id = $2
       RETURNING *`,
      [JSON.stringify(newReactions), messageId]
    );

    const message = result.rows[0];

    // Emit update via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:message-reaction', { message_id: messageId, reactions: newReactions });
    }

    res.json(message);
  } catch (error) {
    logger.error('Reaction error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Pin or unpin a message
router.post('/:id/pin', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const messageId = req.params.id;
    const { is_pinned } = req.body;

    const result = await pool.query(
      `UPDATE public.chat_messages 
       SET is_pinned = $1, pinned_at = $2, pinned_by = $3
       WHERE id = $4
       RETURNING *`,
      [is_pinned, is_pinned ? new Date() : null, is_pinned ? userId : null, messageId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Message not found' });
    }

    const message = result.rows[0];

    // Emit update via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:message-pinned', message);
    }

    res.json(message);
  } catch (error) {
    logger.error('Pin message error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Search messages
router.get('/search', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { q, channel_id, limit = 50 } = req.query;

    if (!q) {
      return res.status(400).json({ error: 'Search query is required' });
    }

    let query = `SELECT * FROM public.chat_messages 
                 WHERE content ILIKE $1`;
    const params: any[] = [`%${q}%`];
    let paramCount = 1;

    if (channel_id) {
      paramCount++;
      query += ` AND channel_id = $${paramCount}`;
      params.push(channel_id);
    }

    query += ` ORDER BY created_at DESC LIMIT $${++paramCount}`;
    params.push(parseInt(limit as string));

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Search messages error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get thread replies
router.get('/:id/replies', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const messageId = req.params.id;

    const result = await pool.query(
      `SELECT * FROM public.chat_messages 
       WHERE thread_id = $1 OR parent_message_id = $1
       ORDER BY created_at ASC`,
      [messageId]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get thread replies error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export chat history
router.get('/export', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { channel_id, format = 'json' } = req.query;

    let query = `SELECT 
      cm.*,
      p.name as user_name,
      p.avatar as user_avatar
    FROM public.chat_messages cm
    LEFT JOIN public.profiles p ON cm.user_id = p.id
    WHERE 1=1`;
    const params: any[] = [];
    let paramCount = 0;

    if (channel_id) {
      paramCount++;
      query += ` AND cm.channel_id = $${paramCount}`;
      params.push(channel_id);
    }

    query += ` ORDER BY cm.created_at ASC`;

    const result = await pool.query(query, params);

    if (format === 'csv') {
      // Convert to CSV
      const headers = ['id', 'user_name', 'content', 'created_at', 'is_edited', 'is_pinned'];
      const csvRows = [headers.join(',')];
      
      result.rows.forEach((row: any) => {
        const values = [
          row.id,
          `"${(row.user_name || '').replace(/"/g, '""')}"`,
          `"${(row.content || '').replace(/"/g, '""')}"`,
          row.created_at,
          row.is_edited,
          row.is_pinned
        ];
        csvRows.push(values.join(','));
      });

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', 'attachment; filename=chat-history.csv');
      res.send(csvRows.join('\n'));
    } else {
      res.json(result.rows);
    }
  } catch (error) {
    logger.error('Export chat history error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

