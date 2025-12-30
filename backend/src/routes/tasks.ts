import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { verifyTaskOwnership } from '../utils/authorization';
import { validate, createTaskSchema, updateTaskSchema, taskIdSchema } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all tasks
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500); // Max 500
    const offset = parseInt(req.query.offset as string) || 0;
    
    // Get tasks where user is the owner OR where user owns the project
    const result = await pool.query(
      `SELECT t.* 
       FROM public.tasks t
       LEFT JOIN public.projects p ON t.project_id = p.id
       WHERE t.user_id = $1 OR p.user_id = $1
       ORDER BY t."order" ASC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) 
       FROM public.tasks t
       LEFT JOIN public.projects p ON t.project_id = p.id
       WHERE t.user_id = $1 OR p.user_id = $1`,
      [userId]
    );
    const total = parseInt(countResult.rows[0].count);

    res.json({
      data: result.rows,
      pagination: {
        total,
        limit,
        offset,
        hasMore: offset + limit < total,
      },
    });
  } catch (error) {
    logger.error('Get tasks error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get task by ID
router.get('/:id', authenticate, validate({ params: taskIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    
    const result = await pool.query(
      'SELECT * FROM public.tasks WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    // Verify ownership
    const isOwner = await verifyTaskOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get task error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create task
router.post('/', authenticate, validate({ body: createTaskSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const {
      title,
      description,
      status,
      priority,
      assignee_id,
      milestone_id,
      project_id,
      deadline,
      estimated_hours,
      actual_hours,
      start_date,
      is_recurring,
      recurrence_pattern,
      recurrence_interval,
      recurrence_end_date,
    } = req.body;

    // Get max order for the status
    const orderResult = await pool.query(
      'SELECT COALESCE(MAX("order"), 0) + 1 as next_order FROM public.tasks WHERE status = $1',
      [status || 'todo']
    );
    const order = orderResult.rows[0].next_order;

    const result = await pool.query(
      `INSERT INTO public.tasks (
        title, description, status, priority, assignee_id, milestone_id, 
        project_id, deadline, user_id, estimated_hours, actual_hours, 
        start_date, is_recurring, recurrence_pattern, recurrence_interval, 
        recurrence_end_date, created_at, updated_at, "order"
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, NOW(), NOW(), $17)
      RETURNING *`,
      [
        title,
        description || null,
        status || 'todo',
        priority || 'medium',
        assignee_id || null,
        milestone_id,
        project_id,
        deadline,
        userId,
        estimated_hours || null,
        actual_hours || null,
        start_date || null,
        is_recurring || false,
        recurrence_pattern || null,
        recurrence_interval || 1,
        recurrence_end_date || null,
        order,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create task error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update task
router.put('/:id', authenticate, validate({ params: updateTaskSchema.params, body: updateTaskSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const {
      title,
      description,
      status,
      priority,
      assignee_id,
      deadline,
      estimated_hours,
      actual_hours,
      order,
      milestone_id,
      start_date,
      is_recurring,
      recurrence_pattern,
      recurrence_interval,
      recurrence_end_date,
      recurrence_count,
    } = req.body;

    // Verify ownership
    const isOwner = await verifyTaskOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramCount++}`);
      values.push(title);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }
    if (status !== undefined) {
      updates.push(`status = $${paramCount++}`);
      values.push(status);
    }
    if (priority !== undefined) {
      updates.push(`priority = $${paramCount++}`);
      values.push(priority);
    }
    if (assignee_id !== undefined) {
      updates.push(`assignee_id = $${paramCount++}`);
      values.push(assignee_id);
    }
    if (deadline !== undefined) {
      updates.push(`deadline = $${paramCount++}`);
      values.push(deadline);
    }
    if (estimated_hours !== undefined) {
      updates.push(`estimated_hours = $${paramCount++}`);
      values.push(estimated_hours);
    }
    if (actual_hours !== undefined) {
      updates.push(`actual_hours = $${paramCount++}`);
      values.push(actual_hours);
    }
    if (order !== undefined) {
      updates.push(`"order" = $${paramCount++}`);
      values.push(order);
    }
    if (milestone_id !== undefined) {
      updates.push(`milestone_id = $${paramCount++}`);
      values.push(milestone_id);
    }
    if (start_date !== undefined) {
      updates.push(`start_date = $${paramCount++}`);
      values.push(start_date);
    }
    if (is_recurring !== undefined) {
      updates.push(`is_recurring = $${paramCount++}`);
      values.push(is_recurring);
    }
    if (recurrence_pattern !== undefined) {
      updates.push(`recurrence_pattern = $${paramCount++}`);
      values.push(recurrence_pattern);
    }
    if (recurrence_interval !== undefined) {
      updates.push(`recurrence_interval = $${paramCount++}`);
      values.push(recurrence_interval);
    }
    if (recurrence_end_date !== undefined) {
      updates.push(`recurrence_end_date = $${paramCount++}`);
      values.push(recurrence_end_date);
    }
    if (recurrence_count !== undefined) {
      updates.push(`recurrence_count = $${paramCount++}`);
      values.push(recurrence_count);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE public.tasks SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Task not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update task error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk update tasks
router.post('/bulk-update', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { task_ids, updates } = req.body;

    if (!Array.isArray(task_ids) || task_ids.length === 0) {
      return res.status(400).json({ error: 'task_ids must be a non-empty array' });
    }

    // Verify ownership of all tasks
    for (const taskId of task_ids) {
      const isOwner = await verifyTaskOwnership(userId, taskId);
      if (!isOwner) {
        return res.status(403).json({ error: `Not authorized to update task ${taskId}` });
      }
    }

    const updateFields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (updates.status !== undefined) {
      updateFields.push(`status = $${paramCount++}`);
      values.push(updates.status);
    }
    if (updates.priority !== undefined) {
      updateFields.push(`priority = $${paramCount++}`);
      values.push(updates.priority);
    }
    if (updates.assignee_id !== undefined) {
      updateFields.push(`assignee_id = $${paramCount++}`);
      values.push(updates.assignee_id);
    }
    if (updates.milestone_id !== undefined) {
      updateFields.push(`milestone_id = $${paramCount++}`);
      values.push(updates.milestone_id);
    }

    if (updateFields.length === 0) {
      return res.status(400).json({ error: 'No valid updates provided' });
    }

    updateFields.push(`updated_at = NOW()`);

    const placeholders = task_ids.map((_, i) => `$${paramCount + i}`).join(', ');
    values.push(...task_ids);

    // Use transaction for bulk update
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const result = await client.query(
        `UPDATE public.tasks SET ${updateFields.join(', ')} 
         WHERE id = ANY(ARRAY[${placeholders}]) 
         RETURNING *`,
        values
      );
      
      await client.query('COMMIT');
      res.json({ updated: result.rows.length, tasks: result.rows });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Bulk update tasks error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Bulk delete tasks
router.post('/bulk-delete', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { task_ids } = req.body;

    if (!Array.isArray(task_ids) || task_ids.length === 0) {
      return res.status(400).json({ error: 'task_ids must be a non-empty array' });
    }

    // Verify ownership of all tasks
    for (const taskId of task_ids) {
      const isOwner = await verifyTaskOwnership(userId, taskId);
      if (!isOwner) {
        return res.status(403).json({ error: `Not authorized to delete task ${taskId}` });
      }
    }

    const placeholders = task_ids.map((_, i) => `$${i + 1}`).join(', ');
    
    // Use transaction for bulk delete
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      const result = await client.query(
        `DELETE FROM public.tasks WHERE id = ANY(ARRAY[${placeholders}]) RETURNING id`,
        task_ids
      );
      
      await client.query('COMMIT');
      res.json({ deleted: result.rows.length, task_ids: result.rows.map(r => r.id) });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Bulk delete tasks error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete task
router.delete('/:id', authenticate, validate({ params: taskIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Verify ownership
    const isOwner = await verifyTaskOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query('DELETE FROM public.tasks WHERE id = $1', [id]);
    res.json({ message: 'Task deleted successfully' });
  } catch (error) {
    logger.error('Delete task error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

