import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getIoInstance } from '../utils/socket';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all user presence
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      `SELECT up.*, p.name, p.avatar
       FROM public.user_presence up
       LEFT JOIN public.profiles p ON up.user_id = p.id
       ORDER BY up.updated_at DESC`
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get presence error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update own presence
router.put('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { status } = req.body;

    if (!status || !['online', 'offline', 'away', 'busy'].includes(status)) {
      return res.status(400).json({ error: 'Valid status is required (online, offline, away, busy)' });
    }

    const result = await pool.query(
      `INSERT INTO public.user_presence (user_id, status, last_seen, updated_at)
       VALUES ($1, $2, NOW(), NOW())
       ON CONFLICT (user_id) 
       DO UPDATE SET 
         status = EXCLUDED.status,
         last_seen = CASE WHEN EXCLUDED.status = 'offline' THEN NOW() ELSE user_presence.last_seen END,
         updated_at = NOW()
       RETURNING *`,
      [userId, status]
    );

    const presence = result.rows[0];

    // Emit via socket.io
    const io = getIoInstance();
    if (io) {
      io.emit('chat:presence-updated', presence);
    }

    res.json(presence);
  } catch (error) {
    logger.error('Update presence error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user presence
router.get('/:userId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.params.userId;

    const result = await pool.query(
      `SELECT up.*, p.name, p.avatar
       FROM public.user_presence up
       LEFT JOIN public.profiles p ON up.user_id = p.id
       WHERE up.user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.json({ user_id: userId, status: 'offline', last_seen: null });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get user presence error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

