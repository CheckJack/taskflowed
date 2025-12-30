import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get comments for a task
router.get('/task/:taskId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params;
    const result = await pool.query(
      `SELECT tc.*, p.name as user_name, p.avatar as user_avatar
       FROM public.task_comments tc
       JOIN public.profiles p ON tc.user_id = p.id
       WHERE tc.task_id = $1
       ORDER BY tc.created_at ASC`,
      [taskId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get task comments error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create comment
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { task_id, content } = req.body;

    if (!task_id || !content) {
      return res.status(400).json({ error: 'task_id and content are required' });
    }

    const result = await pool.query(
      `INSERT INTO public.task_comments (task_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [task_id, userId, content]
    );

    // Get user info for response
    const userResult = await pool.query(
      'SELECT name, avatar FROM public.profiles WHERE id = $1',
      [userId]
    );

    const comment = result.rows[0];
    if (userResult.rows.length > 0) {
      comment.user_name = userResult.rows[0].name;
      comment.user_avatar = userResult.rows[0].avatar;
    }

    res.status(201).json(comment);
  } catch (error) {
    logger.error('Create comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update comment
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'content is required' });
    }

    const result = await pool.query(
      `UPDATE public.task_comments 
       SET content = $1, updated_at = NOW()
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [content, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found or unauthorized' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete comment
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM public.task_comments WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found or unauthorized' });
    }

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    logger.error('Delete comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

