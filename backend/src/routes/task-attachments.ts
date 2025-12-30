import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { logger } from '../utils/logger';

const router = express.Router();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/task-attachments/',
  limits: { fileSize: 50 * 1024 * 1024 }, // 50MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|pdf|doc|docx|xls|xlsx|txt|zip|rar/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      return cb(null, true);
    } else {
      cb(new Error('Invalid file type'));
    }
  },
});

// Get attachments for a task
router.get('/task/:taskId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { taskId } = req.params;
    const result = await pool.query(
      `SELECT ta.*, p.name as user_name
       FROM public.task_attachments ta
       JOIN public.profiles p ON ta.user_id = p.id
       WHERE ta.task_id = $1
       ORDER BY ta.uploaded_at DESC`,
      [taskId]
    );
    res.json(result.rows);
  } catch (error) {
    logger.error('Get task attachments error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload attachment
router.post('/', authenticate, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { task_id } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!task_id) {
      // Clean up uploaded file
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'task_id is required' });
    }

    const filePath = req.file.path;
    const fileName = `${Date.now()}-${req.file.originalname}`;
    const finalPath = path.join('uploads/task-attachments', fileName);

    // Move file to final location
    fs.renameSync(req.file.path, finalPath);

    const result = await pool.query(
      `INSERT INTO public.task_attachments 
       (task_id, user_id, file_name, original_file_name, file_path, file_size, file_type)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [
        task_id,
        userId,
        fileName,
        req.file.originalname,
        finalPath,
        req.file.size,
        req.file.mimetype,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Upload attachment error:', { error: (error as any).message, stack: (error as any).stack });
    if (req.file) {
      fs.unlinkSync(req.file.path);
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Download attachment
router.get('/:id/download', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM public.task_attachments WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Attachment not found' });
    }

    const attachment = result.rows[0];
    const filePath = attachment.file_path;

    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found on server' });
    }

    res.download(filePath, attachment.original_file_name);
  } catch (error) {
    logger.error('Download attachment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete attachment
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      'SELECT * FROM public.task_attachments WHERE id = $1 AND user_id = $2',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Attachment not found or unauthorized' });
    }

    const attachment = result.rows[0];

    // Delete file from filesystem
    if (fs.existsSync(attachment.file_path)) {
      fs.unlinkSync(attachment.file_path);
    }

    await pool.query('DELETE FROM public.task_attachments WHERE id = $1', [id]);

    res.json({ message: 'Attachment deleted successfully' });
  } catch (error) {
    logger.error('Delete attachment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

