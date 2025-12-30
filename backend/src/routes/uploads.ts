import express, { Response, Request } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { exec } from 'child_process';
import { promisify } from 'util';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { uploadLimiter } from '../middleware/rate-limit';
import { getAllowedMimeTypes, validateFileContent } from '../utils/file-validation';
import { logger } from '../utils/logger';

const stat = promisify(fs.stat);
const readdir = promisify(fs.readdir);
const execAsync = promisify(exec);

// Minimum free space required (100MB buffer)
const MIN_FREE_SPACE_BYTES = 100 * 1024 * 1024;

/**
 * Check available disk space
 * Returns available space in bytes, or null if unable to determine
 */
async function getAvailableDiskSpace(dirPath: string): Promise<number | null> {
  try {
    // Try to use df command on Unix-like systems
    if (process.platform !== 'win32') {
      try {
        const { stdout } = await execAsync(`df -B1 "${dirPath}" | tail -1 | awk '{print $4}'`);
        const available = parseInt(stdout.trim(), 10);
        if (!isNaN(available) && available > 0) {
          return available;
        }
      } catch (error) {
        logger.debug('Could not get disk stats via df command', { path: dirPath });
      }
    }
    
    // Fallback: Check if we can write to the directory
    // This doesn't give exact space but verifies writability
    const testFile = path.join(dirPath, `.space-check-${Date.now()}`);
    try {
      fs.writeFileSync(testFile, 'test');
      fs.unlinkSync(testFile);
      // If we can't determine exact space, return null (will allow upload)
      logger.debug('Disk space check unavailable, verifying writability only', { path: dirPath });
      return null;
    } catch (error: any) {
      logger.warn('Upload directory not writable', { path: dirPath, error: (error as any)?.message });
      return 0; // Return 0 to block uploads if not writable
    }
  } catch (error: any) {
    logger.warn('Unable to check disk space', { path: dirPath, error: (error as any)?.message });
    return null; // Unknown state, allow upload (will fail naturally if no space)
  }
}

/**
 * Check if there's enough disk space for upload
 * Returns true if space is available or if we can't determine
 */
async function hasEnoughDiskSpace(dirPath: string, requiredBytes: number): Promise<boolean> {
  const available = await getAvailableDiskSpace(dirPath);
  if (available === null) {
    // If we can't determine, allow the upload but log a warning
    logger.debug('Disk space check unavailable, allowing upload', { dirPath, requiredBytes });
    return true;
  }
  
  // Check against minimum free space requirement
  const hasEnough = available > (requiredBytes + MIN_FREE_SPACE_BYTES);
  
  if (!hasEnough) {
    logger.warn('Insufficient disk space', { 
      available, 
      required: requiredBytes, 
      minimum: MIN_FREE_SPACE_BYTES,
      availableMB: Math.round(available / 1024 / 1024),
      requiredMB: Math.round(requiredBytes / 1024 / 1024)
    });
  }
  
  return hasEnough;
}

const router = express.Router();

// Ensure upload directory exists
const uploadDir = process.env.UPLOAD_DIR || './uploads';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const noteId = req.body.note_id;
    const meetingId = req.body.meeting_id || req.body.project_id || 'general';
    let dir;
    if (noteId) {
      dir = path.join(uploadDir, 'note-attachments', noteId);
    } else {
      dir = path.join(uploadDir, meetingId);
    }
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE || '10485760'), // 10MB default
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = getAllowedMimeTypes();
    // Check if MIME type matches pattern (e.g., image/*)
    const isAllowed = allowedTypes.some(allowedType => {
      if (allowedType.endsWith('/*')) {
        return file.mimetype.startsWith(allowedType.slice(0, -2));
      }
      return file.mimetype === allowedType;
    });
    
    if (!isAllowed) {
      return cb(new Error(`Invalid file type: ${file.mimetype}. Allowed types: ${allowedTypes.join(', ')}`));
    }
    cb(null, true);
  },
});

// Upload meeting document
router.post('/meetings/:meetingId/documents', authenticate, uploadLimiter, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId } = req.params;
    const userId = req.user!.userId;
    const { document_name } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    if (!document_name) {
      // Clean up uploaded file if validation fails
      if (file.path) {
        try {
          fs.unlinkSync(file.path);
        } catch (e) {
          logger.warn('Failed to clean up file after validation error', { path: file.path });
        }
      }
      return res.status(400).json({ error: 'Document name is required' });
    }

    // Check disk space before proceeding
    const uploadDir = path.dirname(file.path);
    const hasSpace = await hasEnoughDiskSpace(uploadDir, file.size);
    if (!hasSpace) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch (e) {
        logger.warn('Failed to clean up file after disk space check', { path: file.path });
      }
      return res.status(507).json({ error: 'Insufficient disk space' });
    }

    // Validate file content matches declared MIME type
    const isValidContent = await validateFileContent(file.path, file.mimetype);
    if (!isValidContent) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch (e) {
        logger.warn('Failed to clean up invalid file', { path: file.path });
      }
      return res.status(400).json({ error: 'File content does not match declared file type' });
    }

    const filePath = `/uploads/${meetingId}/${file.filename}`;

    const result = await pool.query(
      `INSERT INTO public.meeting_documents (
        meeting_id, user_id, document_name, original_file_name, 
        file_path, file_size, file_type, uploaded_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())
      RETURNING *`,
      [
        meetingId,
        userId,
        document_name,
        file.originalname,
        filePath,
        file.size,
        file.mimetype,
      ]
    );

    res.status(201).json(result.rows[0]);
  } catch (error: any) {
    // Clean up file if upload failed
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (e) {
        logger.warn('Failed to clean up file after upload error', { path: req.file.path });
      }
    }
    logger.error('Upload meeting document error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get meeting documents
router.get('/meetings/:meetingId/documents', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { meetingId } = req.params;
    const result = await pool.query(
      'SELECT * FROM public.meeting_documents WHERE meeting_id = $1 ORDER BY uploaded_at DESC',
      [meetingId]
    );
    res.json(result.rows);
  } catch (error: any) {
    logger.error('Get meeting documents error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete meeting document
router.delete('/documents/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Get document info
    const docResult = await pool.query(
      'SELECT file_path, user_id FROM public.meeting_documents WHERE id = $1',
      [id]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: 'Document not found' });
    }

    if (docResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Delete file from filesystem
    // Handle both /uploads/... and relative paths
    let filePath = docResult.rows[0].file_path;
    if (filePath.startsWith('/uploads/')) {
      filePath = path.join(uploadDir, filePath.replace('/uploads/', ''));
    } else {
      filePath = path.join(uploadDir, filePath);
    }
    
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (error: any) {
        logger.error('Error deleting file', { path: filePath, error: error.message });
        // Continue with database deletion even if file deletion fails
      }
    } else {
      logger.warn('File not found during deletion', { path: filePath });
    }

    // Delete from database
    await pool.query('DELETE FROM public.meeting_documents WHERE id = $1', [id]);

    res.json({ message: 'Document deleted successfully' });
  } catch (error: any) {
    logger.error('Delete document error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload note attachment
router.post('/notes/:noteId/attachments', authenticate, uploadLimiter, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { noteId } = req.params;
    const userId = req.user!.userId;
    const { description } = req.body;
    const file = req.file;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Check disk space before proceeding
    const uploadDir = path.dirname(file.path);
    const hasSpace = await hasEnoughDiskSpace(uploadDir, file.size);
    if (!hasSpace) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch (e) {
        logger.warn('Failed to clean up file after disk space check', { path: file.path });
      }
      return res.status(507).json({ error: 'Insufficient disk space' });
    }

    // Validate file content matches declared MIME type
    const isValidContent = await validateFileContent(file.path, file.mimetype);
    if (!isValidContent) {
      // Clean up uploaded file
      try {
        fs.unlinkSync(file.path);
      } catch (e) {
        logger.warn('Failed to clean up invalid file', { path: file.path });
      }
      return res.status(400).json({ error: 'File content does not match declared file type' });
    }

    // Check if user has access to the note
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2 AND nc.can_edit = true))`,
      [noteId, userId]
    );

    if (accessCheck.rows.length === 0) {
      // Delete uploaded file if access denied
      if (file.path) {
        try {
          fs.unlinkSync(file.path);
        } catch (e) {
          // Ignore
        }
      }
      return res.status(403).json({ error: 'Note not found or access denied' });
    }

    const filePath = `/uploads/note-attachments/${noteId}/${file.filename}`;

    const result = await pool.query(
      `INSERT INTO public.note_attachments (
        note_id, file_name, original_file_name, file_path, 
        file_size, file_type, uploaded_by, description, uploaded_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
      RETURNING *`,
      [
        noteId,
        file.filename,
        file.originalname,
        filePath,
        file.size,
        file.mimetype,
        userId,
        description || null,
      ]
    );

    // Get attachment with user info
    const attachmentWithUser = await pool.query(
      `SELECT na.*, p.name as uploaded_by_name, p.email as uploaded_by_email
       FROM public.note_attachments na
       JOIN public.profiles p ON na.uploaded_by = p.id
       WHERE na.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json(attachmentWithUser.rows[0]);
  } catch (error: any) {
    // Clean up file if upload failed
    if (req.file?.path && fs.existsSync(req.file.path)) {
      try {
        fs.unlinkSync(req.file.path);
      } catch (e) {
        logger.warn('Failed to clean up file after upload error', { path: req.file.path });
      }
    }
    logger.error('Upload note attachment error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get note attachment file
router.get('/note-attachments/:noteId/:filename', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { noteId, filename } = req.params;
    const userId = req.user!.userId;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [noteId, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(403).json({ error: 'Note not found or access denied' });
    }

    const filePath = path.join(uploadDir, 'note-attachments', noteId, filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.sendFile(filePath);
  } catch (error: any) {
    logger.error('Get note attachment error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete note attachment
router.delete('/note-attachments/:attachmentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { attachmentId } = req.params;
    const userId = req.user!.userId;

    // Get attachment info and check access
    const attachmentResult = await pool.query(
      `SELECT na.* FROM public.note_attachments na
       JOIN public.notes n ON na.note_id = n.id
       WHERE na.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2 AND nc.can_edit = true))`,
      [attachmentId, userId]
    );

    if (attachmentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Attachment not found or access denied' });
    }

    const attachment = attachmentResult.rows[0];

    // Delete file from filesystem
    let filePath = attachment.file_path;
    if (filePath.startsWith('/uploads/')) {
      filePath = path.join(uploadDir, filePath.replace('/uploads/', ''));
    } else {
      filePath = path.join(uploadDir, filePath);
    }
    
    if (fs.existsSync(filePath)) {
      try {
        fs.unlinkSync(filePath);
      } catch (error: any) {
        logger.error('Error deleting file', { path: filePath, error: error.message });
      }
    }

    // Delete from database
    await pool.query('DELETE FROM public.note_attachments WHERE id = $1', [attachmentId]);

    res.json({ message: 'Attachment deleted successfully' });
  } catch (error: any) {
    logger.error('Delete note attachment error', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Note: File serving is handled by Express static middleware in index.ts

export default router;

