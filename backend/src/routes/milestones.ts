import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { verifyMilestoneOwnership } from '../utils/authorization';
import { validate, createMilestoneSchema, updateMilestoneSchema, milestoneIdSchema } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all milestones
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500); // Max 500
    const offset = parseInt(req.query.offset as string) || 0;
    
    // Get milestones for projects owned by the user
    const result = await pool.query(
      `SELECT m.* 
       FROM public.milestones m
       JOIN public.projects p ON m.project_id = p.id
       WHERE p.user_id = $1
       ORDER BY m."order" ASC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(*) 
       FROM public.milestones m
       JOIN public.projects p ON m.project_id = p.id
       WHERE p.user_id = $1`,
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
    logger.error('Get milestones error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create milestone
router.post('/', authenticate, validate({ body: createMilestoneSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { title, description, project_id, deadline, order } = req.body;

    const result = await pool.query(
      `INSERT INTO public.milestones (title, description, project_id, deadline, user_id, "order", created_at)
       VALUES ($1, $2, $3, $4, $5, $6, NOW())
       RETURNING *`,
      [title, description || null, project_id, deadline, userId, order || 1]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create milestone error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update milestone
router.put('/:id', authenticate, validate({ params: updateMilestoneSchema.params, body: updateMilestoneSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { title, description, deadline, order } = req.body;

    // Verify ownership
    const isOwner = await verifyMilestoneOwnership(userId, id);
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
    if (deadline !== undefined) {
      updates.push(`deadline = $${paramCount++}`);
      values.push(deadline);
    }
    if (order !== undefined) {
      updates.push(`"order" = $${paramCount++}`);
      values.push(order);
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE public.milestones SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Milestone not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update milestone error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete milestone
router.delete('/:id', authenticate, validate({ params: milestoneIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Verify ownership
    const isOwner = await verifyMilestoneOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query('DELETE FROM public.milestones WHERE id = $1', [id]);
    res.json({ message: 'Milestone deleted successfully' });
  } catch (error) {
    logger.error('Delete milestone error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

