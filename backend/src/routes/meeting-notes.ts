import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get notes for a meeting
router.get('/meeting/:meetingId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId } = req.params;
    const result = await pool.query(
      'SELECT * FROM public.meeting_notes WHERE meeting_id = $1 ORDER BY created_at DESC',
      [meetingId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get meeting notes error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create or update meeting note
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { meeting_id, content } = req.body;

    if (!meeting_id || !content) {
      return res.status(400).json({ error: 'Required fields: meeting_id, content' });
    }

    // Check if note already exists for this user and meeting
    const existingNote = await pool.query(
      'SELECT id FROM public.meeting_notes WHERE meeting_id = $1 AND user_id = $2',
      [meeting_id, userId]
    );

    if (existingNote.rows.length > 0) {
      // Update existing note
      const result = await pool.query(
        `UPDATE public.meeting_notes 
         SET content = $1, version = version + 1, updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [content, existingNote.rows[0].id]
      );
      res.json(result.rows[0]);
    } else {
      // Create new note
      const result = await pool.query(
        `INSERT INTO public.meeting_notes (meeting_id, user_id, content, version, created_at, updated_at)
         VALUES ($1, $2, $3, 1, NOW(), NOW())
         RETURNING *`,
        [meeting_id, userId, content]
      );
      res.status(201).json(result.rows[0]);
    }
  } catch (error) {
    logger.error('Create meeting note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update meeting note
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    const result = await pool.query(
      `UPDATE public.meeting_notes 
       SET content = $1, version = version + 1, updated_at = NOW()
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [content, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update meeting note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

