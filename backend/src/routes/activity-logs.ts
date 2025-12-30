import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all activity logs
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const result = await pool.query(
      'SELECT * FROM public.activity_logs ORDER BY created_at DESC LIMIT 100'
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get activity logs error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create activity log
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { action, entity_type, entity_id, entity_name, details } = req.body;

    if (!action || !entity_type) {
      return res.status(400).json({ error: 'Required fields: action, entity_type' });
    }

    const result = await pool.query(
      `INSERT INTO public.activity_logs (user_id, action, entity_type, entity_id, entity_name, details, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING *`,
      [userId, action, entity_type, entity_id || null, entity_name || null, details || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create activity log error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

