import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get notification preferences
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT * FROM public.chat_notification_preferences
       WHERE user_id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      // Return defaults if no preferences exist
      return res.json({
        user_id: userId,
        enabled: true,
        sound_enabled: true,
        desktop_enabled: true,
        email_enabled: false,
        mention_only: false
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get notification preferences error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update notification preferences
router.put('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { enabled, sound_enabled, desktop_enabled, email_enabled, mention_only } = req.body;

    const result = await pool.query(
      `INSERT INTO public.chat_notification_preferences 
       (user_id, enabled, sound_enabled, desktop_enabled, email_enabled, mention_only, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       ON CONFLICT (user_id) 
       DO UPDATE SET 
         enabled = EXCLUDED.enabled,
         sound_enabled = EXCLUDED.sound_enabled,
         desktop_enabled = EXCLUDED.desktop_enabled,
         email_enabled = EXCLUDED.email_enabled,
         mention_only = EXCLUDED.mention_only,
         updated_at = NOW()
       RETURNING *`,
      [
        userId,
        enabled !== undefined ? enabled : true,
        sound_enabled !== undefined ? sound_enabled : true,
        desktop_enabled !== undefined ? desktop_enabled : true,
        email_enabled !== undefined ? email_enabled : false,
        mention_only !== undefined ? mention_only : false
      ]
    );

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update notification preferences error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

