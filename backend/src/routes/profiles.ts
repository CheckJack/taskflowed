import express, { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { uploadLimiter } from '../middleware/rate-limit';
import { validateFileContent } from '../utils/file-validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Configure multer for avatar uploads
const uploadDir = process.env.UPLOAD_DIR || './uploads';
const avatarDir = path.join(uploadDir, 'avatars');
if (!fs.existsSync(avatarDir)) {
  fs.mkdirSync(avatarDir, { recursive: true });
}

const avatarStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, avatarDir);
  },
  filename: (req, file, cb) => {
    const userId = (req as AuthRequest).user!.userId;
    const ext = path.extname(file.originalname);
    cb(null, `${userId}-${Date.now()}${ext}`);
  },
});

const avatarUpload = multer({
  storage: avatarStorage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed.'));
    }
  },
});

// Get all profiles (users) - includes email and created_at for team collaboration
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    // Return profile information including email and created_at for team collaboration
    // This is an authenticated endpoint, so it's safe to return email for team members
    const result = await pool.query(
      'SELECT id, name, email, avatar, created_at, updated_at FROM public.profiles ORDER BY name ASC'
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get profiles error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get profile by ID - public information only (no email unless it's own profile)
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    
    // If requesting own profile, include email; otherwise public info only
    const result = await pool.query(
      id === userId
        ? 'SELECT id, name, email, avatar, created_at, updated_at FROM public.profiles WHERE id = $1'
        : 'SELECT id, name, avatar FROM public.profiles WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get profile error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update own profile
router.put('/me', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, avatar } = req.body;

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (name !== undefined) {
      if (name.trim().length < 1) {
        return res.status(400).json({ error: 'Name cannot be empty' });
      }
      if (name.length > 255) {
        return res.status(400).json({ error: 'Name is too long (max 255 characters)' });
      }
      updates.push(`name = $${paramCount++}`);
      values.push(name.trim());
    }
    if (avatar !== undefined) {
      updates.push(`avatar = $${paramCount++}`);
      values.push(avatar);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    updates.push(`updated_at = NOW()`);
    values.push(userId);

    const result = await pool.query(
      `UPDATE public.profiles SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update profile error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload avatar
router.post('/me/avatar', authenticate, uploadLimiter, avatarUpload.single('avatar'), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Validate file content matches declared MIME type
    const isValidContent = await validateFileContent(file.path, file.mimetype);
    if (!isValidContent) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch (e) {
        logger.warn('Failed to clean up invalid avatar file', { path: file.path });
      }
      return res.status(400).json({ error: 'File content does not match declared file type' });
    }

    // Delete old avatar if it exists
    const profileResult = await pool.query(
      'SELECT avatar FROM public.profiles WHERE id = $1',
      [userId]
    );

    if (profileResult.rows.length > 0 && profileResult.rows[0].avatar) {
      const oldAvatarPath = profileResult.rows[0].avatar;
      // If it's a file path (starts with /uploads/avatars/), try to delete it
      if (oldAvatarPath.startsWith('/uploads/avatars/')) {
        const oldFilePath = path.join(uploadDir, oldAvatarPath.replace('/uploads/', ''));
        if (fs.existsSync(oldFilePath)) {
          try {
            fs.unlinkSync(oldFilePath);
          } catch (error) {
            logger.error('Error deleting old avatar:', { error: (error as any).message, stack: (error as any).stack });
            // Continue even if old file deletion fails
          }
        }
      }
    }

    // Store avatar URL path
    const avatarPath = `/uploads/avatars/${file.filename}`;

    // Update profile with new avatar path
    const result = await pool.query(
      'UPDATE public.profiles SET avatar = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [avatarPath, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    res.json({ avatar: avatarPath });
  } catch (error: any) {
    logger.error('Upload avatar error:', { error: (error as any).message, stack: (error as any).stack });
    if (error.message.includes('Invalid file type')) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

