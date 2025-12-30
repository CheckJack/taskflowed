import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getIoInstance } from '../utils/socket';
import { emitNotification } from '../services/realtime';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all notifications for current user with pagination and filtering
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = parseInt(req.query.limit as string) || 50;
    const offset = parseInt(req.query.offset as string) || 0;
    const type = req.query.type as string | undefined;
    const read = req.query.read as string | undefined;

    let query = 'SELECT * FROM public.notifications WHERE user_id = $1';
    const params: any[] = [userId];
    let paramCount = 1;

    if (type) {
      paramCount++;
      query += ` AND type = $${paramCount}`;
      params.push(type);
    }

    if (read !== undefined) {
      paramCount++;
      query += ` AND read = $${paramCount}`;
      params.push(read === 'true');
    }

    query += ` ORDER BY created_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    params.push(limit, offset);

    const result = await pool.query(query, params);

    // Get total count for pagination
    let countQuery = 'SELECT COUNT(*) FROM public.notifications WHERE user_id = $1';
    const countParams: any[] = [userId];
    let countParamCount = 1;

    if (type) {
      countParamCount++;
      countQuery += ` AND type = $${countParamCount}`;
      countParams.push(type);
    }

    if (read !== undefined) {
      countParamCount++;
      countQuery += ` AND read = $${countParamCount}`;
      countParams.push(read === 'true');
    }

    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].count);

    res.json({
      notifications: result.rows,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total
      }
    });
  } catch (error) {
    logger.error('Get notifications error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create notification
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { type, title, message, user_id, task_id } = req.body;

    if (!type || !title || !message || !user_id) {
      return res.status(400).json({ error: 'Required fields: type, title, message, user_id' });
    }

    const result = await pool.query(
      `INSERT INTO public.notifications (type, title, message, user_id, task_id, read, created_at)
       VALUES ($1, $2, $3, $4, $5, false, NOW())
       RETURNING *`,
      [type, title, message, user_id, task_id || null]
    );

    const notification = result.rows[0];

    // Emit realtime notification via Socket.io
    const io = getIoInstance();
    if (io) {
      emitNotification(io, user_id, notification);
    }

    res.status(201).json(notification);
  } catch (error) {
    logger.error('Create notification error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark notification as read
router.put('/:id/read', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await pool.query(
      'UPDATE public.notifications SET read = true WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Mark notification read error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Mark all notifications as read
router.put('/read-all', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    await pool.query(
      'UPDATE public.notifications SET read = true WHERE user_id = $1 AND read = false',
      [userId]
    );

    res.json({ message: 'All notifications marked as read' });
  } catch (error) {
    logger.error('Mark all notifications read error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete notification
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await pool.query(
      'DELETE FROM public.notifications WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Notification not found' });
    }

    res.json({ message: 'Notification deleted successfully' });
  } catch (error) {
    logger.error('Delete notification error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete all read notifications
router.delete('/read/all', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      'DELETE FROM public.notifications WHERE user_id = $1 AND read = true RETURNING id',
      [userId]
    );

    res.json({ 
      message: 'All read notifications deleted successfully',
      deletedCount: result.rows.length
    });
  } catch (error) {
    logger.error('Delete all read notifications error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get unread count
router.get('/unread/count', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      'SELECT COUNT(*) FROM public.notifications WHERE user_id = $1 AND read = false',
      [userId]
    );

    res.json({ count: parseInt(result.rows[0].count) });
  } catch (error) {
    logger.error('Get unread count error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

