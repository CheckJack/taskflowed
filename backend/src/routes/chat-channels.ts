import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getIoInstance } from '../utils/socket';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all channels
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT c.*, 
       COUNT(DISTINCT cm.id) as message_count,
       EXISTS(SELECT 1 FROM public.chat_channel_members WHERE channel_id = c.id AND user_id = $1) as is_member
       FROM public.chat_channels c
       LEFT JOIN public.chat_messages cm ON cm.channel_id = c.id
       WHERE c.type = 'public' OR EXISTS(
         SELECT 1 FROM public.chat_channel_members 
         WHERE channel_id = c.id AND user_id = $1
       )
       GROUP BY c.id
       ORDER BY c.created_at ASC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get channels error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get channel by ID
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const channelId = req.params.id;
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT c.*, 
       EXISTS(SELECT 1 FROM public.chat_channel_members WHERE channel_id = c.id AND user_id = $2) as is_member
       FROM public.chat_channels c
       WHERE c.id = $1`,
      [channelId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Channel not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get channel error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create a new channel
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, description, type = 'public' } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Channel name is required' });
    }

    const result = await pool.query(
      `INSERT INTO public.chat_channels (name, description, type, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, description || null, type, userId]
    );

    const channel = result.rows[0];

    // Add creator as member
    await pool.query(
      `INSERT INTO public.chat_channel_members (channel_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (channel_id, user_id) DO NOTHING`,
      [channel.id, userId]
    );

    // Emit via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:channel-created', channel);
    }

    res.status(201).json(channel);
  } catch (error) {
    logger.error('Create channel error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Join a channel
router.post('/:id/join', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const channelId = req.params.id;
    const userId = req.user!.userId;

    await pool.query(
      `INSERT INTO public.chat_channel_members (channel_id, user_id)
       VALUES ($1, $2)
       ON CONFLICT (channel_id, user_id) DO NOTHING`,
      [channelId, userId]
    );

    // Emit via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:channel-joined', { channel_id: channelId, user_id: userId });
    }

    res.json({ message: 'Joined channel' });
  } catch (error) {
    logger.error('Join channel error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Leave a channel
router.post('/:id/leave', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const channelId = req.params.id;
    const userId = req.user!.userId;

    await pool.query(
      `DELETE FROM public.chat_channel_members 
       WHERE channel_id = $1 AND user_id = $2`,
      [channelId, userId]
    );

    // Emit via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:channel-left', { channel_id: channelId, user_id: userId });
    }

    res.json({ message: 'Left channel' });
  } catch (error) {
    logger.error('Leave channel error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get channel members
router.get('/:id/members', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const channelId = req.params.id;

    const result = await pool.query(
      `SELECT p.*, ccm.joined_at
       FROM public.chat_channel_members ccm
       JOIN public.profiles p ON ccm.user_id = p.id
       WHERE ccm.channel_id = $1
       ORDER BY ccm.joined_at ASC`,
      [channelId]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get channel members error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

