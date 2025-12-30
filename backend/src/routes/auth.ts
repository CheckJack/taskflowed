import express, { Request, Response } from 'express';
import crypto from 'crypto';
import { pool } from '../config/database';
import { hashPassword, comparePassword, generateToken } from '../utils/auth';
import { authenticate, AuthRequest } from '../middleware/auth';
import { authLimiter, strictLimiter } from '../middleware/rate-limit';
import { validate, signupSchema, signinSchema, changePasswordSchema } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Sign up
router.post('/signup', authLimiter, validate(signupSchema), async (req: Request, res: Response) => {
  try {
    const { email, password, name } = req.body;

    // Check if user already exists
    const existingUser = await pool.query(
      'SELECT id FROM public.users WHERE email = $1',
      [email]
    );

    if (existingUser.rows.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await hashPassword(password);

    // Create user
    const userResult = await pool.query(
      `INSERT INTO public.users (email, encrypted_password, email_confirmed_at, created_at, updated_at)
       VALUES ($1, $2, NOW(), NOW(), NOW())
       RETURNING id, email`,
      [email, hashedPassword]
    );

    const userId = userResult.rows[0].id;

    // Create profile
    await pool.query(
      `INSERT INTO public.profiles (id, name, email, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())`,
      [userId, name, email]
    );

    // Generate token
    const token = generateToken({ userId, email });

    res.status(201).json({
      user: {
        id: userId,
        email,
        name,
      },
      token,
    });
  } catch (error: any) {
    logger.error('Signup error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sign in
router.post('/signin', authLimiter, validate({ body: signinSchema.body }), async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    // Get user with password
    const userResult = await pool.query(
      `SELECT u.id, u.email, u.encrypted_password, p.name, p.avatar
       FROM public.users u
       LEFT JOIN public.profiles p ON u.id = p.id
       WHERE u.email = $1`,
      [email]
    );

    if (userResult.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = userResult.rows[0];

    // Compare password
    const isValid = await comparePassword(password, user.encrypted_password);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate token
    const token = generateToken({ userId: user.id, email: user.email });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
      },
      token,
    });
  } catch (error: any) {
    logger.error('Signin error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get current user
router.get('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT id, name, email, avatar, created_at, updated_at
       FROM public.profiles
       WHERE id = $1`,
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    res.json(result.rows[0]);
  } catch (error: any) {
    logger.error('Get user error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Change password
router.post('/change-password', authenticate, strictLimiter, validate({ body: changePasswordSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { currentPassword, newPassword } = req.body;

    // Get user with password
    const userResult = await pool.query(
      'SELECT encrypted_password FROM public.users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = userResult.rows[0];

    // Verify current password
    const isValid = await comparePassword(currentPassword, user.encrypted_password);

    if (!isValid) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }

    // Hash new password
    const hashedPassword = await hashPassword(newPassword);

    // Update password
    await pool.query(
      'UPDATE public.users SET encrypted_password = $1, updated_at = NOW() WHERE id = $2',
      [hashedPassword, userId]
    );

    res.json({ message: 'Password changed successfully' });
  } catch (error: any) {
    logger.error('Change password error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Sign out (client-side token removal, but we can add server-side token blacklist if needed)
router.post('/signout', authenticate, async (req: AuthRequest, res: Response) => {
  res.json({ message: 'Signed out successfully' });
});

// Admin password reset - REMOVED FOR PRODUCTION SECURITY
// This endpoint was removed for security reasons. Use proper password reset flow instead.

// Sync Supabase user - creates backend user from Supabase user info and returns token
router.post('/sync-supabase', async (req: Request, res: Response) => {
  try {
    const { supabase_user_id, email, name } = req.body;

    if (!supabase_user_id || !email) {
      return res.status(400).json({ error: 'supabase_user_id and email are required' });
    }

    // Check if user already exists by Supabase ID first
    let userResult = await pool.query(
      'SELECT id FROM public.users WHERE id = $1',
      [supabase_user_id]
    );

    let userId: string;

    if (userResult.rows.length > 0) {
      // User exists with this ID
      userId = userResult.rows[0].id;
    } else {
      // Check if user exists by email
      const emailResult = await pool.query(
        'SELECT id FROM public.users WHERE email = $1',
        [email]
      );

      if (emailResult.rows.length > 0) {
        // User exists with different ID, use existing ID
        userId = emailResult.rows[0].id;
      } else {
        // Create new user (without password, since they auth via Supabase)
        // Use a random password that will never be used
        const randomPassword = `supabase_${supabase_user_id}_${Date.now()}`;
        const hashedPassword = await hashPassword(randomPassword);

        const newUserResult = await pool.query(
          `INSERT INTO public.users (id, email, encrypted_password, email_confirmed_at, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW(), NOW())
           RETURNING id`,
          [supabase_user_id, email, hashedPassword]
        );

        userId = newUserResult.rows[0].id;
      }
    }

    // Ensure profile exists (create or update)
    await pool.query(
      `INSERT INTO public.profiles (id, name, email, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())
       ON CONFLICT (id) DO UPDATE SET name = $2, email = $3, updated_at = NOW()`,
      [userId, name || email.split('@')[0], email]
    );

    // Generate token
    const token = generateToken({ userId, email });

    // Get profile
    const profileResult = await pool.query(
      'SELECT id, name, email, avatar FROM public.profiles WHERE id = $1',
      [userId]
    );

    res.json({
      user: profileResult.rows[0],
      token,
    });
  } catch (error: any) {
    logger.error('Sync Supabase user error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get user preferences
router.get('/preferences', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      'SELECT preferences FROM public.user_preferences WHERE user_id = $1',
      [userId]
    );

    if (result.rows.length === 0) {
      // Return default preferences if none exist
      return res.json({});
    }

    res.json(result.rows[0].preferences || {});
  } catch (error: any) {
    logger.error('Get preferences error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update user preferences
router.put('/preferences', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const preferences = req.body;

    // Upsert preferences
    const result = await pool.query(
      `INSERT INTO public.user_preferences (user_id, preferences, updated_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id) 
       DO UPDATE SET preferences = $2, updated_at = NOW()
       RETURNING preferences`,
      [userId, JSON.stringify(preferences)]
    );

    res.json(result.rows[0].preferences);
  } catch (error: any) {
    logger.error('Update preferences error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get API keys
router.get('/api-keys', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT id, name, key_prefix, permissions, last_used_at, created_at
       FROM public.api_keys
       WHERE user_id = $1
       ORDER BY created_at DESC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error: any) {
    logger.error('Get API keys error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create API key
router.post('/api-keys', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, permissions } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'API key name is required' });
    }

    // Generate API key
    const apiKey = `tf_${crypto.randomBytes(32).toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
    const keyPrefix = apiKey.substring(0, 12);

    // Store hashed key
    const result = await pool.query(
      `INSERT INTO public.api_keys (user_id, name, key_hash, key_prefix, permissions)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, name, key_prefix, permissions, created_at`,
      [userId, name.trim(), keyHash, keyPrefix, JSON.stringify(permissions || [])]
    );

    // Return the full key only once (client should save it)
    res.json({
      ...result.rows[0],
      key: apiKey, // Only returned on creation
    });
  } catch (error: any) {
    logger.error('Create API key error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete API key
router.delete('/api-keys/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Verify ownership
    const checkResult = await pool.query(
      'SELECT id FROM public.api_keys WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'API key not found' });
    }

    await pool.query(
      'DELETE FROM public.api_keys WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    res.json({ message: 'API key deleted successfully' });
  } catch (error: any) {
    logger.error('Delete API key error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export user data
router.get('/export', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const format = req.query.format as string || 'json';

    // Get all user data
    const [profile, projects, tasks, milestones, notes, meetings] = await Promise.all([
      pool.query('SELECT * FROM public.profiles WHERE id = $1', [userId]),
      pool.query('SELECT * FROM public.projects WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM public.tasks WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM public.milestones WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM public.notes WHERE user_id = $1', [userId]),
      pool.query('SELECT * FROM public.meetings WHERE user_id = $1', [userId]),
    ]);

    const data = {
      export_date: new Date().toISOString(),
      user: profile.rows[0],
      projects: projects.rows,
      tasks: tasks.rows,
      milestones: milestones.rows,
      notes: notes.rows,
      meetings: meetings.rows,
    };

    if (format === 'csv') {
      // Simple CSV export (just tasks for now)
      const csv = [
        ['Type', 'ID', 'Title', 'Status', 'Created At'].join(','),
        ...tasks.rows.map((t: any) => [
          'Task',
          t.id,
          `"${t.title.replace(/"/g, '""')}"`,
          t.status,
          t.created_at,
        ].join(',')),
      ].join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=taskflow-export-${Date.now()}.csv`);
      return res.send(csv);
    }

    // JSON export
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=taskflow-export-${Date.now()}.json`);
    res.json(data);
  } catch (error: any) {
    logger.error('Export data error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete account
router.delete('/delete-account', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'Password is required' });
    }

    // Verify password
    const userResult = await pool.query(
      'SELECT encrypted_password FROM public.users WHERE id = $1',
      [userId]
    );

    if (userResult.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const isValid = await comparePassword(password, userResult.rows[0].encrypted_password);

    if (!isValid) {
      return res.status(401).json({ error: 'Invalid password' });
    }

    // Use transaction for account deletion (cascade will delete all related data)
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      
      // Delete user (cascade will delete all related data)
      await client.query('DELETE FROM public.users WHERE id = $1', [userId]);
      
      await client.query('COMMIT');
      res.json({ message: 'Account deleted successfully' });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error: any) {
    logger.error('Delete account error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

