import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { verifyProjectOwnership } from '../utils/authorization';
import { validate, createProjectSchema, updateProjectSchema, projectIdSchema } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all projects
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500); // Max 500
    const offset = parseInt(req.query.offset as string) || 0;
    
    const result = await pool.query(
      `SELECT * FROM public.projects 
       WHERE user_id = $1 
       ORDER BY "order" ASC 
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    // Get total count for pagination metadata
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM public.projects WHERE user_id = $1',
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
  } catch (error: any) {
    logger.error('Get projects error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get project by ID
router.get('/:id', authenticate, validate({ params: projectIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    
    const result = await pool.query(
      'SELECT * FROM public.projects WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Project not found' });
    }

    // Verify ownership
    const isOwner = await verifyProjectOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error('Get project error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create project
router.post('/', authenticate, validate({ body: createProjectSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, description, color } = req.body;

    // Get max order
    const orderResult = await pool.query(
      'SELECT COALESCE(MAX("order"), 0) + 1 as next_order FROM public.projects'
    );
    const order = orderResult.rows[0].next_order;

    const result = await pool.query(
      `INSERT INTO public.projects (name, description, color, user_id, created_at, updated_at, "order")
       VALUES ($1, $2, $3, $4, NOW(), NOW(), $5)
       RETURNING *`,
      [name, description || null, color || 'hsl(168 84% 50%)', userId, order]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    logger.error('Create project error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update project
router.put('/:id', authenticate, validate({ params: updateProjectSchema.params, body: updateProjectSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { name, description, color, order } = req.body;

    // Verify ownership
    const isOwner = await verifyProjectOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      values.push(name);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      values.push(description);
    }
    if (color !== undefined) {
      updates.push(`color = $${paramCount++}`);
      values.push(color);
    }
    if (order !== undefined) {
      updates.push(`"order" = $${paramCount++}`);
      values.push(order);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE public.projects SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error('Update project error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete project
router.delete('/:id', authenticate, validate({ params: projectIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Verify ownership
    const isOwner = await verifyProjectOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query('DELETE FROM public.projects WHERE id = $1', [id]);

    res.json({ message: 'Project deleted successfully' });
  } catch (error: any) {
    logger.error('Delete project error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

