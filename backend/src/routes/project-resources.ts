import express, { Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { uploadLimiter } from '../middleware/rate-limit';
import { logger } from '../utils/logger';

const router = express.Router();

const uploadDir = process.env.UPLOAD_DIR || './uploads';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '104857600'); // 100MB default
const ALLOWED_FILE_TYPES = (process.env.ALLOWED_FILE_TYPES || 'image/*,video/*,audio/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation,text/*,application/json').split(',');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const projectId = req.params.projectId || 'general';
    const folderId = req.body.folder_id;
    const folderPath = folderId ? path.join('projects', projectId, 'folders', folderId) : path.join('projects', projectId);
    const dir = path.join(uploadDir, folderPath);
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

// File type validation
const fileFilter = (req: any, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  // Check if file type is allowed
  const isAllowed = ALLOWED_FILE_TYPES.some(allowedType => {
    if (allowedType.endsWith('/*')) {
      return file.mimetype.startsWith(allowedType.slice(0, -2));
    }
    return file.mimetype === allowedType;
  });

  if (!isAllowed) {
    return cb(new Error(`File type ${file.mimetype} is not allowed. Allowed types: ${ALLOWED_FILE_TYPES.join(', ')}`));
  }

  cb(null, true);
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
  },
  fileFilter,
});

// Helper function to calculate file hash
const calculateFileHash = (filePath: string): Promise<string> => {
  return new Promise((resolve, reject) => {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolve(hash.digest('hex')));
  });
};

// Helper function to check permissions
const checkResourcePermission = async (resourceId: string, userId: string, permission: 'view' | 'download' | 'edit' | 'delete'): Promise<boolean> => {
  // Check if user owns the resource
  const ownerResult = await pool.query(
    'SELECT user_id FROM public.project_resources WHERE id = $1',
    [resourceId]
  );

  if (ownerResult.rows.length === 0) return false;
  if (ownerResult.rows[0].user_id === userId) return true;

  // Check sharing permissions
  const permResult = await pool.query(
    `SELECT * FROM public.project_resource_sharing_permissions 
     WHERE resource_id = $1 AND user_id = $2 
     AND (expires_at IS NULL OR expires_at > NOW())
     AND permission_type IN ($3, 'delete')`,
    [resourceId, userId, permission]
  );

  return permResult.rows.length > 0;
};

// Get project resources (with search, folder filtering, etc.)
router.get('/projects/:projectId/resources', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params;
    const { search, folder_id, file_type, tags, sort = 'created_at_desc' } = req.query;
    const userId = req.user!.userId;

    // Check if new columns exist
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'project_resources' 
      AND column_name IN ('parent_folder_id', 'is_archived', 'description', 'tags', 'download_count', 'updated_at')
    `);
    const hasNewColumns = columnCheck.rows.length > 0;
    const columns = columnCheck.rows.map((r: any) => r.column_name);
    const hasParentFolder = hasNewColumns && columns.includes('parent_folder_id');
    const hasDescription = hasNewColumns && columns.includes('description');
    const hasTags = hasNewColumns && columns.includes('tags');
    const hasArchived = hasNewColumns && columns.includes('is_archived');
    const hasUpdatedAt = hasNewColumns && columns.includes('updated_at');
    const hasDownloadCount = hasNewColumns && columns.includes('download_count');

    let selectFields = 'pr.*, u.name as user_name';
    if (hasParentFolder) {
      selectFields += ', pf.name as folder_name, COUNT(DISTINCT prv.id) as version_count';
    }

    let query = `
      SELECT ${selectFields}
      FROM public.project_resources pr
      ${hasParentFolder ? 'LEFT JOIN public.project_resource_folders pf ON pr.parent_folder_id = pf.id' : ''}
      LEFT JOIN public.profiles u ON pr.user_id = u.id
      ${hasParentFolder ? 'LEFT JOIN public.project_resource_versions prv ON pr.id = prv.resource_id' : ''}
      WHERE pr.project_id = $1
      ${hasArchived ? 'AND COALESCE(pr.is_archived, false) = false' : ''}
    `;
    const params: any[] = [projectId];
    let paramCount = 1;

    // Search filter
    if (search) {
      paramCount++;
      if (hasDescription) {
        query += ` AND (pr.file_name ILIKE $${paramCount} OR COALESCE(pr.description, '') ILIKE $${paramCount})`;
      } else {
        query += ` AND pr.file_name ILIKE $${paramCount}`;
      }
      params.push(`%${search}%`);
    }

    // Folder filter
    if (hasParentFolder) {
      if (folder_id) {
        paramCount++;
        query += ` AND pr.parent_folder_id = $${paramCount}`;
        params.push(folder_id);
      } else if (folder_id === 'null' || folder_id === '') {
        query += ` AND pr.parent_folder_id IS NULL`;
      }
    }

    // File type filter
    if (file_type) {
      paramCount++;
      query += ` AND pr.file_type = $${paramCount}`;
      params.push(file_type);
    }

    // Tags filter
    if (tags && hasTags) {
      paramCount++;
      const tagArray = Array.isArray(tags) ? tags : [tags];
      query += ` AND pr.tags && $${paramCount}`;
      params.push(tagArray);
    }

    if (hasParentFolder) {
      query += ` GROUP BY pr.id, pf.name, u.name`;
    }

    // Sorting
    const sortMap: Record<string, string> = {
      'created_at_desc': 'pr.created_at DESC',
      'created_at_asc': 'pr.created_at ASC',
      'updated_at_desc': hasUpdatedAt ? 'pr.updated_at DESC' : 'pr.created_at DESC',
      'updated_at_asc': hasUpdatedAt ? 'pr.updated_at ASC' : 'pr.created_at ASC',
      'file_name_asc': 'pr.file_name ASC',
      'file_name_desc': 'pr.file_name DESC',
      'file_size_desc': 'pr.file_size DESC',
      'file_size_asc': 'pr.file_size ASC',
      'download_count_desc': hasDownloadCount ? 'pr.download_count DESC' : 'pr.created_at DESC',
    };
    query += ` ORDER BY ${sortMap[sort as string] || 'pr.created_at DESC'}`;

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Get project resources error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get resource by ID with metadata
router.get('/resources/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await pool.query(
      `SELECT pr.*, 
              pf.name as folder_name,
              u.name as user_name,
              p.name as project_name
       FROM public.project_resources pr
       LEFT JOIN public.project_resource_folders pf ON pr.parent_folder_id = pf.id
       LEFT JOIN public.profiles u ON pr.user_id = u.id
       LEFT JOIN public.projects p ON pr.project_id = p.id
       WHERE pr.id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'view');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get resource error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload project resource
router.post('/projects/:projectId/resources', authenticate, uploadLimiter, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;
    const file = req.file;
    const { folder_id, description, tags } = req.body;

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Calculate file hash
    const fileHash = await calculateFileHash(file.path);

    // Check if file already exists (by hash)
    const existingResult = await pool.query(
      'SELECT id FROM public.project_resources WHERE file_hash = $1 AND project_id = $2',
      [fileHash, projectId]
    );

    const folderPath = folder_id ? `folders/${folder_id}` : '';
    const filePath = `/uploads/projects/${projectId}/${folderPath}/${file.filename}`;

    const tagsArray = tags ? (Array.isArray(tags) ? tags : tags.split(',').map((t: string) => t.trim())) : null;

    const result = await pool.query(
      `INSERT INTO public.project_resources (
        project_id, user_id, file_name, file_path, file_size, file_type, 
        parent_folder_id, description, tags, file_hash, created_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW())
      RETURNING *`,
      [
        projectId,
        userId,
        file.originalname,
        filePath,
        file.size,
        file.mimetype,
        folder_id || null,
        description || null,
        tagsArray,
        fileHash,
      ]
    );

    // Create initial version
    const versionResult = await pool.query(
      `INSERT INTO public.project_resource_versions (
        resource_id, version_number, file_path, file_size, file_hash, created_by
      )
      VALUES ($1, 1, $2, $3, $4, $5)
      RETURNING *`,
      [result.rows[0].id, filePath, file.size, fileHash, userId]
    );

    // Update resource with current version
    await pool.query(
      'UPDATE public.project_resources SET current_version_id = $1 WHERE id = $2',
      [versionResult.rows[0].id, result.rows[0].id]
    );

    res.status(201).json({ ...result.rows[0], current_version_id: versionResult.rows[0].id });
  } catch (error: any) {
    logger.error('Upload project resource error:', { error: (error as any).message, stack: (error as any).stack });
    if (error.message.includes('File type')) {
      return res.status(400).json({ error: error.message });
    }
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File size exceeds maximum limit of ${MAX_FILE_SIZE / 1024 / 1024}MB` });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update resource metadata
router.put('/resources/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { file_name, description, tags, metadata, parent_folder_id } = req.body;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'edit');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updates: string[] = [];
    const params: any[] = [];
    let paramCount = 1;

    if (file_name !== undefined) {
      updates.push(`file_name = $${paramCount++}`);
      params.push(file_name);
    }
    if (description !== undefined) {
      updates.push(`description = $${paramCount++}`);
      params.push(description);
    }
    if (tags !== undefined) {
      updates.push(`tags = $${paramCount++}`);
      params.push(Array.isArray(tags) ? tags : tags.split(',').map((t: string) => t.trim()));
    }
    if (metadata !== undefined) {
      updates.push(`metadata = $${paramCount++}`);
      params.push(JSON.stringify(metadata));
    }
    if (parent_folder_id !== undefined) {
      updates.push(`parent_folder_id = $${paramCount++}`);
      params.push(parent_folder_id || null);
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await pool.query(
      `UPDATE public.project_resources SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      params
    );

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update resource error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete project resource
router.delete('/resources/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'delete');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const docResult = await pool.query(
      'SELECT file_path, user_id FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (docResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    // Delete file from filesystem
    const filePath = path.join(uploadDir, docResult.rows[0].file_path.replace('/uploads/', ''));
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }

    // Delete all versions
    const versionsResult = await pool.query(
      'SELECT file_path FROM public.project_resource_versions WHERE resource_id = $1',
      [id]
    );
    for (const version of versionsResult.rows) {
      const versionPath = path.join(uploadDir, version.file_path.replace('/uploads/', ''));
      if (fs.existsSync(versionPath) && versionPath !== filePath) {
        try {
          fs.unlinkSync(versionPath);
        } catch (err) {
          logger.error('Error deleting version file:', err);
        }
      }
    }

    await pool.query('DELETE FROM public.project_resources WHERE id = $1', [id]);

    res.json({ message: 'Resource deleted successfully' });
  } catch (error) {
    logger.error('Delete resource error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// FOLDER OPERATIONS
// ============================================================================

// Get folders
router.get('/projects/:projectId/folders', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params;
    const { parent_folder_id } = req.query;

    // Check if folders table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'project_resource_folders'
      )
    `);
    
    if (!tableCheck.rows[0].exists) {
      return res.json([]); // Return empty array if table doesn't exist yet
    }

    let query = 'SELECT * FROM public.project_resource_folders WHERE project_id = $1';
    const params: any[] = [projectId];

    if (parent_folder_id) {
      query += ' AND parent_folder_id = $2';
      params.push(parent_folder_id);
    } else if (parent_folder_id === 'null' || parent_folder_id === '') {
      query += ' AND parent_folder_id IS NULL';
    }

    query += ' ORDER BY name ASC';

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Get folders error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create folder
router.post('/projects/:projectId/folders', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { projectId } = req.params;
    const userId = req.user!.userId;
    const { name, parent_folder_id } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Folder name is required' });
    }

    const result = await pool.query(
      `INSERT INTO public.project_resource_folders (
        project_id, name, parent_folder_id, user_id, created_at
      )
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING *`,
      [projectId, name, parent_folder_id || null, userId]
    );

    // Create folder directory
    const folderPath = path.join(uploadDir, 'projects', projectId, 'folders', result.rows[0].id);
    if (!fs.existsSync(folderPath)) {
      fs.mkdirSync(folderPath, { recursive: true });
    }

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create folder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update folder
router.put('/folders/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { name, parent_folder_id } = req.body;

    // Check ownership
    const folderResult = await pool.query(
      'SELECT user_id FROM public.project_resource_folders WHERE id = $1',
      [id]
    );

    if (folderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    if (folderResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const updates: string[] = [];
    const params: any[] = [];
    let paramCount = 1;

    if (name !== undefined) {
      updates.push(`name = $${paramCount++}`);
      params.push(name);
    }
    if (parent_folder_id !== undefined) {
      updates.push(`parent_folder_id = $${paramCount++}`);
      params.push(parent_folder_id || null);
    }

    updates.push(`updated_at = NOW()`);
    params.push(id);

    const result = await pool.query(
      `UPDATE public.project_resource_folders SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      params
    );

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update folder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete folder
router.delete('/folders/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check ownership
    const folderResult = await pool.query(
      'SELECT user_id, project_id FROM public.project_resource_folders WHERE id = $1',
      [id]
    );

    if (folderResult.rows.length === 0) {
      return res.status(404).json({ error: 'Folder not found' });
    }

    if (folderResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Check if folder has resources
    const resourcesResult = await pool.query(
      'SELECT COUNT(*) as count FROM public.project_resources WHERE parent_folder_id = $1',
      [id]
    );

    if (parseInt(resourcesResult.rows[0].count) > 0) {
      return res.status(400).json({ error: 'Cannot delete folder with files. Please move or delete files first.' });
    }

    // Delete folder directory
    const folderPath = path.join(uploadDir, 'projects', folderResult.rows[0].project_id, 'folders', id);
    if (fs.existsSync(folderPath)) {
      fs.rmSync(folderPath, { recursive: true, force: true });
    }

    await pool.query('DELETE FROM public.project_resource_folders WHERE id = $1', [id]);

    res.json({ message: 'Folder deleted successfully' });
  } catch (error) {
    logger.error('Delete folder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// VERSION OPERATIONS
// ============================================================================

// Get versions
router.get('/resources/:id/versions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'view');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT prv.*, u.name as created_by_name
       FROM public.project_resource_versions prv
       LEFT JOIN public.profiles u ON prv.created_by = u.id
       WHERE prv.resource_id = $1
       ORDER BY prv.version_number DESC`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get versions error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Upload new version
router.post('/resources/:id/versions', authenticate, uploadLimiter, upload.single('file'), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const file = req.file;
    const { change_description } = req.body;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'edit');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    // Get resource info
    const resourceResult = await pool.query(
      'SELECT project_id, parent_folder_id, file_path FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (resourceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    // Get next version number
    const versionResult = await pool.query(
      'SELECT COALESCE(MAX(version_number), 0) + 1 as next_version FROM public.project_resource_versions WHERE resource_id = $1',
      [id]
    );
    const nextVersion = versionResult.rows[0].next_version;

    // Calculate file hash
    const fileHash = await calculateFileHash(file.path);

    const folderPath = resourceResult.rows[0].parent_folder_id ? `folders/${resourceResult.rows[0].parent_folder_id}` : '';
    const versionPath = `/uploads/projects/${resourceResult.rows[0].project_id}/${folderPath}/versions/${id}_v${nextVersion}_${file.filename}`;

    // Move file to versions directory
    const versionsDir = path.join(uploadDir, 'projects', resourceResult.rows[0].project_id, folderPath, 'versions');
    if (!fs.existsSync(versionsDir)) {
      fs.mkdirSync(versionsDir, { recursive: true });
    }
    const finalPath = path.join(versionsDir, `${id}_v${nextVersion}_${file.filename}`);
    fs.renameSync(file.path, finalPath);

    // Create version record
    const versionInsertResult = await pool.query(
      `INSERT INTO public.project_resource_versions (
        resource_id, version_number, file_path, file_size, file_hash, change_description, created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *`,
      [id, nextVersion, versionPath, file.size, fileHash, change_description || null, userId]
    );

    // Update resource with new version
    await pool.query(
      `UPDATE public.project_resources 
       SET file_path = $1, file_size = $2, file_hash = $3, current_version_id = $4, updated_at = NOW()
       WHERE id = $5`,
      [versionPath, file.size, fileHash, versionInsertResult.rows[0].id, id]
    );

    res.status(201).json(versionInsertResult.rows[0]);
  } catch (error: any) {
    logger.error('Upload version error:', { error: (error as any).message, stack: (error as any).stack });
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: `File size exceeds maximum limit of ${MAX_FILE_SIZE / 1024 / 1024}MB` });
    }
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Restore version
router.post('/resources/:id/versions/:versionId/restore', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id, versionId } = req.params;
    const userId = req.user!.userId;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'edit');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    // Get version info
    const versionResult = await pool.query(
      'SELECT * FROM public.project_resource_versions WHERE id = $1 AND resource_id = $2',
      [versionId, id]
    );

    if (versionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Version not found' });
    }

    const version = versionResult.rows[0];

    // Update resource to point to this version
    await pool.query(
      `UPDATE public.project_resources 
       SET file_path = $1, file_size = $2, file_hash = $3, current_version_id = $4, updated_at = NOW()
       WHERE id = $5`,
      [version.file_path, version.file_size, version.file_hash, versionId, id]
    );

    res.json({ message: 'Version restored successfully' });
  } catch (error) {
    logger.error('Restore version error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// SHARING PERMISSIONS
// ============================================================================

// Get sharing permissions
router.get('/resources/:id/permissions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check if user owns the resource
    const resourceResult = await pool.query(
      'SELECT user_id FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (resourceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    if (resourceResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT prsp.*, u.name as user_name, u.email as user_email, 
              g.name as granted_by_name
       FROM public.project_resource_sharing_permissions prsp
       LEFT JOIN public.profiles u ON prsp.user_id = u.id
       LEFT JOIN public.profiles g ON prsp.granted_by = g.id
       WHERE prsp.resource_id = $1
       ORDER BY prsp.granted_at DESC`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get permissions error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create/update sharing permission
router.post('/resources/:id/permissions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { user_id, permission_type, expires_at } = req.body;

    // Check if user owns the resource
    const resourceResult = await pool.query(
      'SELECT user_id FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (resourceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    if (resourceResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!user_id || !permission_type) {
      return res.status(400).json({ error: 'user_id and permission_type are required' });
    }

    // Upsert permission
    const result = await pool.query(
      `INSERT INTO public.project_resource_sharing_permissions (
        resource_id, user_id, permission_type, granted_by, expires_at
      )
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (resource_id, user_id, permission_type)
      DO UPDATE SET expires_at = $5, granted_at = NOW()
      RETURNING *`,
      [id, user_id, permission_type, userId, expires_at || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create permission error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete sharing permission
router.delete('/resources/:id/permissions/:permissionId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id, permissionId } = req.params;
    const userId = req.user!.userId;

    // Check if user owns the resource
    const resourceResult = await pool.query(
      'SELECT user_id FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (resourceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    if (resourceResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query(
      'DELETE FROM public.project_resource_sharing_permissions WHERE id = $1 AND resource_id = $2',
      [permissionId, id]
    );

    res.json({ message: 'Permission deleted successfully' });
  } catch (error) {
    logger.error('Delete permission error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// COMMENTS
// ============================================================================

// Get comments
router.get('/resources/:id/comments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'view');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT prc.*, u.name as user_name, u.avatar as user_avatar
       FROM public.project_resource_comments prc
       LEFT JOIN public.profiles u ON prc.user_id = u.id
       WHERE prc.resource_id = $1 AND prc.parent_comment_id IS NULL
       ORDER BY prc.created_at ASC`,
      [id]
    );

    // Get replies for each comment
    for (const comment of result.rows) {
      const repliesResult = await pool.query(
        `SELECT prc.*, u.name as user_name, u.avatar as user_avatar
         FROM public.project_resource_comments prc
         LEFT JOIN public.profiles u ON prc.user_id = u.id
         WHERE prc.parent_comment_id = $1
         ORDER BY prc.created_at ASC`,
        [comment.id]
      );
      comment.replies = repliesResult.rows;
    }

    res.json(result.rows);
  } catch (error) {
    logger.error('Get comments error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create comment
router.post('/resources/:id/comments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { content, parent_comment_id } = req.body;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'view');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    if (!content) {
      return res.status(400).json({ error: 'Comment content is required' });
    }

    const result = await pool.query(
      `INSERT INTO public.project_resource_comments (
        resource_id, user_id, content, parent_comment_id, created_at
      )
      VALUES ($1, $2, $3, $4, NOW())
      RETURNING *`,
      [id, userId, content, parent_comment_id || null]
    );

    // Get comment with user info
    const commentResult = await pool.query(
      `SELECT prc.*, u.name as user_name, u.avatar as user_avatar
       FROM public.project_resource_comments prc
       LEFT JOIN public.profiles u ON prc.user_id = u.id
       WHERE prc.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json(commentResult.rows[0]);
  } catch (error) {
    logger.error('Create comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update comment
router.put('/resources/comments/:commentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { commentId } = req.params;
    const userId = req.user!.userId;
    const { content } = req.body;

    // Check ownership
    const commentResult = await pool.query(
      'SELECT user_id FROM public.project_resource_comments WHERE id = $1',
      [commentId]
    );

    if (commentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (commentResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `UPDATE public.project_resource_comments 
       SET content = $1, updated_at = NOW()
       WHERE id = $2
       RETURNING *`,
      [content, commentId]
    );

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete comment
router.delete('/resources/comments/:commentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { commentId } = req.params;
    const userId = req.user!.userId;

    // Check ownership
    const commentResult = await pool.query(
      'SELECT user_id FROM public.project_resource_comments WHERE id = $1',
      [commentId]
    );

    if (commentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    if (commentResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    await pool.query('DELETE FROM public.project_resource_comments WHERE id = $1', [commentId]);

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    logger.error('Delete comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// DOWNLOAD TRACKING
// ============================================================================

// Download resource (with tracking)
router.get('/resources/:id/download', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const { version_id } = req.query;

    // Check permissions
    const hasPermission = await checkResourcePermission(id, userId, 'download');
    if (!hasPermission) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    let filePath: string;
    let fileName: string;

    if (version_id) {
      // Download specific version
      const versionResult = await pool.query(
        'SELECT file_path, version_number FROM public.project_resource_versions WHERE id = $1 AND resource_id = $2',
        [version_id, id]
      );

      if (versionResult.rows.length === 0) {
        return res.status(404).json({ error: 'Version not found' });
      }

      filePath = versionResult.rows[0].file_path;
      const resourceResult = await pool.query(
        'SELECT file_name FROM public.project_resources WHERE id = $1',
        [id]
      );
      fileName = resourceResult.rows[0].file_name;
    } else {
      // Download current version
      const resourceResult = await pool.query(
        'SELECT file_path, file_name FROM public.project_resources WHERE id = $1',
        [id]
      );

      if (resourceResult.rows.length === 0) {
        return res.status(404).json({ error: 'Resource not found' });
      }

      filePath = resourceResult.rows[0].file_path;
      fileName = resourceResult.rows[0].file_name;
    }

    // Log download
    await pool.query(
      `INSERT INTO public.project_resource_download_logs (
        resource_id, user_id, version_id, ip_address, user_agent
      )
      VALUES ($1, $2, $3, $4, $5)`,
      [id, userId, version_id || null, req.ip || req.socket.remoteAddress, req.get('user-agent')]
    );

    // Send file
    const fullPath = path.join(uploadDir, filePath.replace('/uploads/', ''));
    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: 'File not found' });
    }

    res.download(fullPath, fileName);
  } catch (error) {
    logger.error('Download resource error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get download logs
router.get('/resources/:id/download-logs', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Check if user owns the resource
    const resourceResult = await pool.query(
      'SELECT user_id FROM public.project_resources WHERE id = $1',
      [id]
    );

    if (resourceResult.rows.length === 0) {
      return res.status(404).json({ error: 'Resource not found' });
    }

    if (resourceResult.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      `SELECT prdl.*, u.name as user_name, u.email as user_email
       FROM public.project_resource_download_logs prdl
       LEFT JOIN public.profiles u ON prdl.user_id = u.id
       WHERE prdl.resource_id = $1
       ORDER BY prdl.downloaded_at DESC
       LIMIT 100`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get download logs error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
