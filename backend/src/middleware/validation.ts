import { Request, Response, NextFunction } from 'express';
import { z, ZodSchema, ZodError, ZodObject, ZodRawShape } from 'zod';

/**
 * Validation middleware factory
 * Creates a middleware that validates request data using Zod schemas
 * Supports nested schemas like { body: ZodObject, params: ZodObject, query: ZodObject }
 */
export function validate(schema: {
  body?: ZodSchema;
  params?: ZodSchema;
  query?: ZodSchema;
}) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (schema.body) {
        req.body = await schema.body.parseAsync(req.body);
      }
      if (schema.params) {
        const parsed = await schema.params.parseAsync(req.params);
        req.params = parsed as typeof req.params;
      }
      if (schema.query) {
        const parsed = await schema.query.parseAsync(req.query);
        req.query = parsed as typeof req.query;
      }
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const zodError = error as ZodError;
        return res.status(400).json({
          error: 'Validation error',
          details: zodError.issues.map((issue: any) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        });
      }
      next(error);
    }
  };
}

// Common validation schemas

export const emailSchema = z.string().email('Invalid email format');
export const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number')
  .regex(/[^a-zA-Z0-9]/, 'Password must contain at least one special character');

export const uuidSchema = z.string().uuid('Invalid UUID format');

// Auth validation schemas
export const signupSchema = {
  body: z.object({
    email: emailSchema,
    password: passwordSchema,
    name: z.string().min(1, 'Name is required').max(255, 'Name is too long'),
  }),
};

export const signinSchema = {
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required'),
  }),
};

export const changePasswordSchema = {
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordSchema,
  }),
};

// Project validation schemas
export const createProjectSchema = {
  body: z.object({
    name: z.string().min(1, 'Project name is required').max(255, 'Project name is too long'),
    description: z.string().max(5000, 'Description is too long').optional(),
    color: z.string().regex(/^hsl\([\d\s%]+\)$/, 'Invalid color format').optional(),
  }),
};

export const updateProjectSchema = {
  params: z.object({
    id: uuidSchema,
  }),
  body: z.object({
    name: z.string().min(1).max(255).optional(),
    description: z.string().max(5000).optional(),
    color: z.string().regex(/^hsl\([\d\s%]+\)$/).optional(),
    order: z.number().int().optional(),
  }),
};

export const projectIdSchema = {
  params: z.object({
    id: uuidSchema,
  }),
};

// Task validation schemas
export const createTaskSchema = {
  body: z.object({
    title: z.string().min(1, 'Title is required').max(500, 'Title is too long'),
    description: z.string().max(10000, 'Description is too long').optional(),
    status: z.enum(['todo', 'in-progress', 'done']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    assignee_id: uuidSchema.optional(),
    milestone_id: uuidSchema,
    project_id: uuidSchema,
    deadline: z.string().datetime('Invalid deadline format'),
    estimated_hours: z.number().positive().optional(),
    actual_hours: z.number().nonnegative().optional(),
    start_date: z.string().datetime().optional(),
    is_recurring: z.boolean().optional(),
    recurrence_pattern: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
    recurrence_interval: z.number().int().positive().optional(),
    recurrence_end_date: z.string().datetime().optional(),
  }),
};

export const updateTaskSchema = {
  params: z.object({
    id: uuidSchema,
  }),
  body: z.object({
    title: z.string().min(1).max(500).optional(),
    description: z.string().max(10000).optional(),
    status: z.enum(['todo', 'in-progress', 'done']).optional(),
    priority: z.enum(['low', 'medium', 'high']).optional(),
    assignee_id: uuidSchema.nullable().optional(),
    deadline: z.string().datetime().optional(),
    estimated_hours: z.number().positive().optional(),
    actual_hours: z.number().nonnegative().optional(),
    order: z.number().int().optional(),
    milestone_id: uuidSchema.optional(),
    start_date: z.string().datetime().optional(),
    is_recurring: z.boolean().optional(),
    recurrence_pattern: z.enum(['daily', 'weekly', 'monthly', 'yearly']).optional(),
    recurrence_interval: z.number().int().positive().optional(),
    recurrence_end_date: z.string().datetime().optional(),
    recurrence_count: z.number().int().nonnegative().optional(),
  }),
};

export const taskIdSchema = {
  params: z.object({
    id: uuidSchema,
  }),
};

// Milestone validation schemas
export const createMilestoneSchema = {
  body: z.object({
    title: z.string().min(1, 'Title is required').max(500, 'Title is too long'),
    description: z.string().max(5000, 'Description is too long').optional(),
    project_id: uuidSchema,
    deadline: z.string().datetime('Invalid deadline format'),
    order: z.number().int().optional(),
  }),
};

export const updateMilestoneSchema = {
  params: z.object({
    id: uuidSchema,
  }),
  body: z.object({
    title: z.string().min(1).max(500).optional(),
    description: z.string().max(5000).optional(),
    deadline: z.string().datetime().optional(),
    order: z.number().int().optional(),
  }),
};

export const milestoneIdSchema = {
  params: z.object({
    id: uuidSchema,
  }),
};

// Meeting validation schemas
export const createMeetingSchema = {
  body: z.object({
    title: z.string().min(1, 'Title is required').max(500, 'Title is too long'),
    objective: z.string().max(5000, 'Objective is too long').optional(),
    scheduled_at: z.string().datetime('Invalid scheduled_at format'),
    expected_duration_minutes: z.number().int().min(15).max(480).optional(),
    project_id: uuidSchema.optional(),
    jitsi_server_url: z.string().url('Invalid URL format').optional(),
    participant_ids: z.array(uuidSchema).optional(),
  }),
};

export const updateMeetingSchema = {
  params: z.object({
    id: uuidSchema,
  }),
  body: z.object({
    title: z.string().min(1).max(500).optional(),
    objective: z.string().max(5000).optional(),
    scheduled_at: z.string().datetime().optional(),
    expected_duration_minutes: z.number().int().min(15).max(480).optional(),
    status: z.enum(['scheduled', 'active', 'finished', 'cancelled']).optional(),
    started_at: z.string().datetime().optional(),
    ended_at: z.string().datetime().optional(),
    whiteboard_snapshot_id: uuidSchema.optional(),
  }),
};

export const meetingIdSchema = {
  params: z.object({
    id: uuidSchema,
  }),
};

// Profile validation schemas
export const updateProfileSchema = {
  body: z.object({
    name: z.string().min(1).max(255).optional(),
    avatar: z.string().url().optional(),
  }),
};

