import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get dependencies for a task
router.get('/task/:taskId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params;
    const result = await pool.query(
      `SELECT td.*, t.title as depends_on_title, t.status as depends_on_status
       FROM public.task_dependencies td
       JOIN public.tasks t ON td.depends_on_task_id = t.id
       WHERE td.task_id = $1`,
      [taskId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get task dependencies error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get tasks that depend on this task
router.get('/depends-on/:taskId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params;
    const result = await pool.query(
      `SELECT td.*, t.title as task_title, t.status as task_status
       FROM public.task_dependencies td
       JOIN public.tasks t ON td.task_id = t.id
       WHERE td.depends_on_task_id = $1`,
      [taskId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get dependent tasks error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create dependency
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { task_id, depends_on_task_id, dependency_type } = req.body;

    if (!task_id || !depends_on_task_id) {
      return res.status(400).json({ error: 'task_id and depends_on_task_id are required' });
    }

    if (task_id === depends_on_task_id) {
      return res.status(400).json({ error: 'Task cannot depend on itself' });
    }

    // Check for circular dependencies
    const circularCheck = await pool.query(
      `SELECT 1 FROM public.task_dependencies 
       WHERE task_id = $1 AND depends_on_task_id = $2`,
      [depends_on_task_id, task_id]
    );

    if (circularCheck.rows.length > 0) {
      return res.status(400).json({ error: 'Circular dependency detected' });
    }

    const result = await pool.query(
      `INSERT INTO public.task_dependencies (task_id, depends_on_task_id, dependency_type)
       VALUES ($1, $2, $3)
       ON CONFLICT (task_id, depends_on_task_id) DO NOTHING
       RETURNING *`,
      [task_id, depends_on_task_id, dependency_type || 'blocks']
    );

    if (result.rows.length === 0) {
      return res.status(409).json({ error: 'Dependency already exists' });
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create dependency error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete dependency
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    await pool.query('DELETE FROM public.task_dependencies WHERE id = $1', [id]);
    res.json({ message: 'Dependency deleted successfully' });
  } catch (error) {
    logger.error('Delete dependency error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

