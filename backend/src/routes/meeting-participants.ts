import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get participants for a meeting
router.get('/meetings/:meetingId/participants', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId } = req.params;
    // Use LEFT JOIN to handle cases where profile might not exist
    // Fallback to user email if profile doesn't exist
    const result = await pool.query(
      `SELECT 
        mp.id,
        mp.meeting_id,
        mp.user_id,
        mp.is_required,
        mp.created_at,
        COALESCE(p.name, u.email, 'Unknown User') as name,
        COALESCE(p.email, u.email, '') as email,
        COALESCE(p.avatar, '') as avatar
       FROM public.meeting_participants mp
       LEFT JOIN public.profiles p ON mp.user_id = p.id
       LEFT JOIN public.users u ON mp.user_id = u.id
       WHERE mp.meeting_id = $1
       ORDER BY mp.created_at ASC`,
      [meetingId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get meeting participants error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add participant to meeting
router.post('/meetings/:meetingId/participants', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId } = req.params;
    const userId = req.user!.userId;
    const { user_id, is_required } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }

    // Check if user is organizer
    const meetingCheck = await pool.query(
      'SELECT organizer_id FROM public.meetings WHERE id = $1',
      [meetingId]
    );

    if (meetingCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    if (meetingCheck.rows[0].organizer_id !== userId) {
      return res.status(403).json({ error: 'Only the organizer can add participants' });
    }

    const result = await pool.query(
      `INSERT INTO public.meeting_participants (meeting_id, user_id, is_required, created_at)
       VALUES ($1, $2, $3, NOW())
       ON CONFLICT (meeting_id, user_id) DO UPDATE SET is_required = $3
       RETURNING *`,
      [meetingId, user_id, is_required || false]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Add meeting participant error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove participant from meeting
router.delete('/meetings/:meetingId/participants/:userId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId, userId: participantUserId } = req.params;
    const userId = req.user!.userId;

    // Check if user is organizer
    const meetingCheck = await pool.query(
      'SELECT organizer_id FROM public.meetings WHERE id = $1',
      [meetingId]
    );

    if (meetingCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    if (meetingCheck.rows[0].organizer_id !== userId && participantUserId !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query(
      'DELETE FROM public.meeting_participants WHERE meeting_id = $1 AND user_id = $2',
      [meetingId, participantUserId]
    );

    res.json({ message: 'Participant removed successfully' });
  } catch (error) {
    logger.error('Remove meeting participant error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

