import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { logger } from '../utils/logger';

const router = express.Router();

// Get all notes accessible to the user (owned, shared, or collaborative)
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { filter, sort, search, project_id, tag, favorite } = req.query;
    
    // Build WHERE clause
    let whereConditions = [
      `(n.user_id = $1
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1))`
    ];
    const params: any[] = [userId];
    let paramCount = 2;

    // Apply filters
    if (filter === 'my') {
      whereConditions.push(`n.user_id = $1`);
    } else if (filter === 'shared') {
      whereConditions.push(`EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1)`);
    } else if (filter === 'collaborations') {
      whereConditions.push(`EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1)`);
    }

    // Check if is_favorite column exists
    let hasFavoriteColumn = false;
    try {
      const columnCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_schema = 'public' 
          AND table_name = 'notes'
          AND column_name = 'is_favorite'
        )
      `);
      hasFavoriteColumn = columnCheck.rows[0].exists;
    } catch (e) {
      // Column doesn't exist, skip favorite filter
    }

    if (favorite === 'true' && hasFavoriteColumn) {
      whereConditions.push(`COALESCE(n.is_favorite, false) = true`);
    } else if (favorite === 'true' && !hasFavoriteColumn) {
      // If favorite filter requested but column doesn't exist, return empty results
      whereConditions.push(`1 = 0`);
    }

    // Check if project_id column exists
    let hasProjectColumn = false;
    try {
      const columnCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.columns 
          WHERE table_schema = 'public' 
          AND table_name = 'notes'
          AND column_name = 'project_id'
        )
      `);
      hasProjectColumn = columnCheck.rows[0].exists;
    } catch (e) {
      // Column doesn't exist
    }

    if (project_id && hasProjectColumn) {
      whereConditions.push(`n.project_id = $${paramCount++}`);
      params.push(project_id);
    } else if (project_id && !hasProjectColumn) {
      // If project filter requested but column doesn't exist, return empty results
      whereConditions.push(`1 = 0`);
    }

    // Check if note_tags table exists
    let hasTagsTable = false;
    try {
      const tableCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'note_tags'
        )
      `);
      hasTagsTable = tableCheck.rows[0].exists;
    } catch (e) {
      // Table doesn't exist
    }

    if (tag && hasTagsTable) {
      whereConditions.push(`EXISTS (SELECT 1 FROM public.note_tags nt WHERE nt.note_id = n.id AND nt.tag_name = $${paramCount++})`);
      params.push(tag);
    } else if (tag && !hasTagsTable) {
      // If tag filter requested but table doesn't exist, return empty results
      whereConditions.push(`1 = 0`);
    }

    if (search) {
      whereConditions.push(`(n.title ILIKE $${paramCount} OR n.content ILIKE $${paramCount})`);
      params.push(`%${search}%`);
      paramCount++;
    }

    // Build ORDER BY clause (reuse hasFavoriteColumn from above)

    let orderBy = 'n.updated_at DESC';
    if (sort === 'title_asc') {
      orderBy = 'n.title ASC';
    } else if (sort === 'title_desc') {
      orderBy = 'n.title DESC';
    } else if (sort === 'created_asc') {
      orderBy = 'n.created_at ASC';
    } else if (sort === 'created_desc') {
      orderBy = 'n.created_at DESC';
    } else if (sort === 'updated_asc') {
      orderBy = 'n.updated_at ASC';
    } else if (sort === 'favorite') {
      if (hasFavoriteColumn) {
        orderBy = 'COALESCE(n.is_favorite, false) DESC, n.updated_at DESC';
      } else {
        orderBy = 'n.updated_at DESC'; // Fallback if column doesn't exist
      }
    }

    // Build SELECT with optional columns
    const selectFields = `n.*,
        CASE 
          WHEN n.user_id = $1 THEN 'owner'
          WHEN EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1) THEN 'collaborator'
          WHEN EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1) THEN 'shared'
          ELSE 'none'
        END as access_type`;

    // Try to get tags if table exists, otherwise return empty array
    let tagsSubquery = `ARRAY[]::TEXT[] as tags`;
    try {
      // Check if note_tags table exists
      const tableCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'note_tags'
        )
      `);
      if (tableCheck.rows[0].exists) {
        tagsSubquery = `COALESCE(
          (SELECT array_agg(nt.tag_name) FROM public.note_tags nt WHERE nt.note_id = n.id),
          ARRAY[]::TEXT[]
        ) as tags`;
      }
    } catch (e) {
      // Table doesn't exist, use empty array
    }

    const result = await pool.query(
      `SELECT DISTINCT ${selectFields},
        ${tagsSubquery}
      FROM public.notes n
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY ${orderBy}`,
      params
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get notes error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get note by ID with collaborators and shares
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check if user has access to this note
    const accessCheck = await pool.query(
      `SELECT n.*,
        CASE 
          WHEN n.user_id = $1 THEN 'owner'
          WHEN EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1) THEN 'collaborator'
          WHEN EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1) THEN 'shared'
          ELSE 'none'
        END as access_type
      FROM public.notes n
      WHERE n.id = $2
        AND (n.user_id = $1
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1))`,
      [userId, id]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const note = accessCheck.rows[0];

    // Get collaborators
    const collaboratorsResult = await pool.query(
      `SELECT nc.*, p.name, p.email, p.avatar
       FROM public.note_collaborators nc
       JOIN public.profiles p ON nc.user_id = p.id
       WHERE nc.note_id = $1`,
      [id]
    );

    // Get shared users
    const sharesResult = await pool.query(
      `SELECT ns.*, p.name, p.email, p.avatar
       FROM public.note_shares ns
       JOIN public.profiles p ON ns.user_id = p.id
       WHERE ns.note_id = $1`,
      [id]
    );

    // Get tags if table exists
    let tags: string[] = [];
    try {
      const tableCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'note_tags'
        )
      `);
      if (tableCheck.rows[0].exists) {
        const tagsResult = await pool.query(
          `SELECT tag_name FROM public.note_tags WHERE note_id = $1`,
          [id]
        );
        tags = tagsResult.rows.map(t => t.tag_name);
      }
    } catch (e) {
      // Table doesn't exist, use empty array
    }

    res.json({
      ...note,
      collaborators: collaboratorsResult.rows,
      shared_with: sharesResult.rows,
      tags: tags,
    });
  } catch (error) {
    logger.error('Get note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create a new note
router.post('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { title, content, is_private, project_id, task_id, template_id, tags } = req.body;

    if (!title) {
      return res.status(400).json({ error: 'Title is required' });
    }

    // If template_id is provided, get template content
    let finalTitle = title;
    let finalContent = content || '';
    if (template_id) {
      const templateResult = await pool.query(
        'SELECT title, content FROM public.note_templates WHERE id = $1 AND (user_id = $2 OR is_public = true)',
        [template_id, userId]
      );
      if (templateResult.rows.length > 0) {
        finalTitle = title || templateResult.rows[0].title;
        finalContent = content || templateResult.rows[0].content;
      }
    }

    // Build INSERT with optional columns
    let insertFields = 'title, content, user_id, is_private';
    let insertValues = '$1, $2, $3, $4';
    let insertParams: any[] = [finalTitle, finalContent, userId, is_private !== false];
    let paramCount = 5;

    // Check which optional columns exist
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'notes'
    `);
    const existingColumns = columnCheck.rows.map((r: any) => r.column_name);

    if (existingColumns.includes('project_id') && project_id) {
      insertFields += ', project_id';
      insertValues += `, $${paramCount++}`;
      insertParams.push(project_id);
    }
    if (existingColumns.includes('task_id') && task_id) {
      insertFields += ', task_id';
      insertValues += `, $${paramCount++}`;
      insertParams.push(task_id);
    }
    if (existingColumns.includes('template_id') && template_id) {
      insertFields += ', template_id';
      insertValues += `, $${paramCount++}`;
      insertParams.push(template_id);
    }
    if (existingColumns.includes('category_id') && req.body.category_id) {
      insertFields += ', category_id';
      insertValues += `, $${paramCount++}`;
      insertParams.push(req.body.category_id);
    }

    const result = await pool.query(
      `INSERT INTO public.notes (${insertFields})
       VALUES (${insertValues})
       RETURNING *`,
      insertParams
    );

    const noteId = result.rows[0].id;

    // Create initial version
    try {
      await pool.query(
        `INSERT INTO public.note_versions (note_id, title, content, version_number, created_by, change_summary)
         VALUES ($1, $2, $3, 1, $4, 'Initial version')`,
        [noteId, finalTitle, finalContent, userId]
      );
    } catch (e) {
      // Version table might not exist yet, ignore
      logger.debug('Note: versioning table may not exist yet');
    }

    // Add tags if provided and table exists
    let noteTags: string[] = [];
    if (tags && Array.isArray(tags) && tags.length > 0) {
      try {
        const tableCheck = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'note_tags'
          )
        `);
        if (tableCheck.rows[0].exists) {
          for (const tag of tags) {
            if (tag && typeof tag === 'string' && tag.trim()) {
              await pool.query(
                'INSERT INTO public.note_tags (note_id, tag_name) VALUES ($1, $2) ON CONFLICT (note_id, tag_name) DO NOTHING',
                [noteId, tag.trim()]
              );
            }
          }
          const tagsResult = await pool.query(
            'SELECT tag_name FROM public.note_tags WHERE note_id = $1',
            [noteId]
          );
          noteTags = tagsResult.rows.map(t => t.tag_name);
        }
      } catch (e) {
        // Table doesn't exist, skip tags
      }
    }

    res.status(201).json({
      ...result.rows[0],
      tags: noteTags,
    });
  } catch (error) {
    logger.error('Create note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update a note
router.put('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { title, content, is_private } = req.body;

    // Check if user can edit (owner or collaborator with edit permission)
    const accessCheck = await pool.query(
      `SELECT n.user_id,
        EXISTS (
          SELECT 1 FROM public.note_collaborators nc 
          WHERE nc.note_id = n.id AND nc.user_id = $1 AND nc.can_edit = true
        ) as is_collaborator
      FROM public.notes n
      WHERE n.id = $2`,
      [userId, id]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const { user_id, is_collaborator } = accessCheck.rows[0];
    if (user_id !== userId && !is_collaborator) {
      return res.status(403).json({ error: 'You do not have permission to edit this note' });
    }

    const updateFields: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (title !== undefined) {
      updateFields.push(`title = $${paramCount++}`);
      values.push(title);
    }
    if (content !== undefined) {
      updateFields.push(`content = $${paramCount++}`);
      values.push(content);
    }
    if (is_private !== undefined && user_id === userId) {
      // Only owner can change privacy
      updateFields.push(`is_private = $${paramCount++}`);
      values.push(is_private);
    }
    // Check which optional columns exist before updating
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'notes'
    `);
    const existingColumns = columnCheck.rows.map((r: any) => r.column_name);

    if (req.body.is_favorite !== undefined && existingColumns.includes('is_favorite')) {
      updateFields.push(`is_favorite = $${paramCount++}`);
      values.push(req.body.is_favorite);
    }
    if (req.body.project_id !== undefined && user_id === userId && existingColumns.includes('project_id')) {
      // Only owner can change project
      updateFields.push(`project_id = $${paramCount++}`);
      values.push(req.body.project_id || null);
    }
    if (req.body.task_id !== undefined && user_id === userId && existingColumns.includes('task_id')) {
      // Only owner can change task
      updateFields.push(`task_id = $${paramCount++}`);
      values.push(req.body.task_id || null);
    }
    if (req.body.category_id !== undefined && user_id === userId) {
      // Check if category_id column exists
      if (existingColumns.includes('category_id')) {
        updateFields.push(`category_id = $${paramCount++}`);
        values.push(req.body.category_id || null);
      }
    }

    updateFields.push(`updated_at = NOW()`);
    values.push(id);

    // Get current note before update for versioning
    const currentNote = await pool.query('SELECT title, content, current_version FROM public.notes WHERE id = $1', [id]);
    const oldVersion = currentNote.rows[0];

    const result = await pool.query(
      `UPDATE public.notes
       SET ${updateFields.join(', ')}
       WHERE id = $${paramCount}
       RETURNING *`,
      values
    );

    // Create new version if content or title changed
    if ((title !== undefined && title !== oldVersion.title) || 
        (content !== undefined && content !== oldVersion.content)) {
      try {
        const newVersion = (oldVersion.current_version || 1) + 1;
        await pool.query(
          `UPDATE public.notes SET current_version = $1 WHERE id = $2`,
          [newVersion, id]
        );
        await pool.query(
          `INSERT INTO public.note_versions (note_id, title, content, version_number, created_by, change_summary)
           VALUES ($1, $2, $3, $4, $5, 'Updated')`,
          [
            id,
            result.rows[0].title,
            result.rows[0].content,
            newVersion,
            userId
          ]
        );
      } catch (e) {
        // Version table might not exist yet, ignore
        logger.debug('Note: versioning table may not exist yet');
      }
    }

    // Update tags if provided and table exists
    let noteTags: string[] = [];
    if (req.body.tags !== undefined && Array.isArray(req.body.tags)) {
      try {
        const tableCheck = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'note_tags'
          )
        `);
        if (tableCheck.rows[0].exists) {
          // Delete existing tags
          await pool.query('DELETE FROM public.note_tags WHERE note_id = $1', [id]);
          
          // Add new tags
          for (const tag of req.body.tags) {
            if (tag && typeof tag === 'string' && tag.trim()) {
              await pool.query(
                'INSERT INTO public.note_tags (note_id, tag_name) VALUES ($1, $2)',
                [id, tag.trim()]
              );
            }
          }
          const tagsResult = await pool.query(
            'SELECT tag_name FROM public.note_tags WHERE note_id = $1',
            [id]
          );
          noteTags = tagsResult.rows.map(t => t.tag_name);
        }
      } catch (e) {
        // Table doesn't exist, skip tags
      }
    } else {
      // Get existing tags if not updating
      try {
        const tableCheck = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'note_tags'
          )
        `);
        if (tableCheck.rows[0].exists) {
          const tagsResult = await pool.query(
            'SELECT tag_name FROM public.note_tags WHERE note_id = $1',
            [id]
          );
          noteTags = tagsResult.rows.map(t => t.tag_name);
        }
      } catch (e) {
        // Table doesn't exist, use empty array
      }
    }

    res.json({
      ...result.rows[0],
      tags: noteTags,
    });
  } catch (error) {
    logger.error('Update note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete a note (only owner)
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM public.notes WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or you do not have permission to delete it' });
    }

    res.json({ message: 'Note deleted successfully' });
  } catch (error) {
    logger.error('Delete note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Add collaborator to a note
router.post('/:id/collaborators', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { collaborator_id, can_edit } = req.body;

    if (!collaborator_id) {
      return res.status(400).json({ error: 'collaborator_id is required' });
    }

    // Check if user is the owner
    const noteCheck = await pool.query(
      'SELECT user_id FROM public.notes WHERE id = $1',
      [id]
    );

    if (noteCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    if (noteCheck.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Only the note owner can add collaborators' });
    }

    if (noteCheck.rows[0].user_id === collaborator_id) {
      return res.status(400).json({ error: 'Cannot add yourself as a collaborator' });
    }

    // Check if collaborator exists
    const userCheck = await pool.query(
      'SELECT id FROM public.users WHERE id = $1',
      [collaborator_id]
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_collaborators (note_id, user_id, can_edit, added_by)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (note_id, user_id) 
       DO UPDATE SET can_edit = $3, added_by = $4
       RETURNING *`,
      [id, collaborator_id, can_edit !== false, userId]
    );

    // Get collaborator profile
    const collaboratorProfile = await pool.query(
      'SELECT id, name, email, avatar FROM public.profiles WHERE id = $1',
      [collaborator_id]
    );

    res.status(201).json({
      ...result.rows[0],
      name: collaboratorProfile.rows[0]?.name,
      email: collaboratorProfile.rows[0]?.email,
      avatar: collaboratorProfile.rows[0]?.avatar,
    });
  } catch (error) {
    logger.error('Add collaborator error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Remove collaborator from a note
router.delete('/:id/collaborators/:collaboratorId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id, collaboratorId } = req.params;

    // Check if user is the owner
    const noteCheck = await pool.query(
      'SELECT user_id FROM public.notes WHERE id = $1',
      [id]
    );

    if (noteCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    if (noteCheck.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Only the note owner can remove collaborators' });
    }

    const result = await pool.query(
      'DELETE FROM public.note_collaborators WHERE note_id = $1 AND user_id = $2 RETURNING *',
      [id, collaboratorId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Collaborator not found' });
    }

    res.json({ message: 'Collaborator removed successfully' });
  } catch (error) {
    logger.error('Remove collaborator error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Share note with a user (read-only)
router.post('/:id/share', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { user_id } = req.body;

    if (!user_id) {
      return res.status(400).json({ error: 'user_id is required' });
    }

    // Check if user is the owner
    const noteCheck = await pool.query(
      'SELECT user_id FROM public.notes WHERE id = $1',
      [id]
    );

    if (noteCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    if (noteCheck.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Only the note owner can share notes' });
    }

    if (noteCheck.rows[0].user_id === user_id) {
      return res.status(400).json({ error: 'Cannot share note with yourself' });
    }

    // Check if user exists
    const userCheck = await pool.query(
      'SELECT id FROM public.users WHERE id = $1',
      [user_id]
    );

    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_shares (note_id, user_id, shared_by)
       VALUES ($1, $2, $3)
       ON CONFLICT (note_id, user_id) DO NOTHING
       RETURNING *`,
      [id, user_id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Note is already shared with this user' });
    }

    // Get shared user profile
    const sharedUserProfile = await pool.query(
      'SELECT id, name, email, avatar FROM public.profiles WHERE id = $1',
      [user_id]
    );

    res.status(201).json({
      ...result.rows[0],
      name: sharedUserProfile.rows[0]?.name,
      email: sharedUserProfile.rows[0]?.email,
      avatar: sharedUserProfile.rows[0]?.avatar,
    });
  } catch (error) {
    logger.error('Share note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Unshare note with a user
router.delete('/:id/share/:userId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id, userId: shareUserId } = req.params;

    // Check if user is the owner
    const noteCheck = await pool.query(
      'SELECT user_id FROM public.notes WHERE id = $1',
      [id]
    );

    if (noteCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    if (noteCheck.rows[0].user_id !== userId) {
      return res.status(403).json({ error: 'Only the note owner can unshare notes' });
    }

    const result = await pool.query(
      'DELETE FROM public.note_shares WHERE note_id = $1 AND user_id = $2 RETURNING *',
      [id, shareUserId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Share not found' });
    }

    res.json({ message: 'Note unshared successfully' });
  } catch (error) {
    logger.error('Unshare note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Toggle favorite status
router.patch('/:id/favorite', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check if column exists
    const columnCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.columns 
        WHERE table_schema = 'public' 
        AND table_name = 'notes'
        AND column_name = 'is_favorite'
      )
    `);

    if (!columnCheck.rows[0].exists) {
      return res.status(400).json({ error: 'Favorite feature not available. Please run the database migration.' });
    }

    // Check if user has access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `UPDATE public.notes
       SET is_favorite = COALESCE(NOT is_favorite, true), updated_at = NOW()
       WHERE id = $1
       RETURNING *`,
      [id]
    );

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Toggle favorite error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all tags for user's notes
router.get('/tags/list', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Check if table exists
    const tableCheck = await pool.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_schema = 'public' 
        AND table_name = 'note_tags'
      )
    `);

    if (!tableCheck.rows[0].exists) {
      // Return empty array if table doesn't exist
      return res.json([]);
    }

    const result = await pool.query(
      `SELECT DISTINCT nt.tag_name, COUNT(*) as count
       FROM public.note_tags nt
       JOIN public.notes n ON nt.note_id = n.id
       WHERE n.user_id = $1
          OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1)
          OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1)
       GROUP BY nt.tag_name
       ORDER BY count DESC, nt.tag_name ASC`,
      [userId]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get tags error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Note Templates
router.get('/templates', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Check if table exists
    try {
      const tableCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'note_templates'
        )
      `);

      if (!tableCheck.rows[0].exists) {
        // Return empty array if table doesn't exist
        return res.json([]);
      }

      const result = await pool.query(
        `SELECT * FROM public.note_templates
         WHERE user_id = $1 OR is_public = true
         ORDER BY created_at DESC`,
        [userId]
      );

      res.json(result.rows);
    } catch (tableError) {
      // If table doesn't exist or query fails, return empty array
      logger.warn('Note templates table may not exist yet', { error: (tableError as any)?.message });
      return res.json([]);
    }
  } catch (error) {
    logger.error('Get templates error:', { error: (error as any).message, stack: (error as any).stack });
    // Return empty array instead of error to prevent UI issues
    res.json([]);
  }
});

router.post('/templates', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, title, content, is_public } = req.body;

    if (!name || !title) {
      return res.status(400).json({ error: 'Name and title are required' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_templates (name, title, content, user_id, is_public)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, title, content || '', userId, is_public === true]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create template error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/templates/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM public.note_templates WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Template not found or access denied' });
    }

    res.json({ message: 'Template deleted successfully' });
  } catch (error) {
    logger.error('Delete template error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Export note
router.get('/:id/export', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { format = 'markdown' } = req.query;

    // Check if user has access
    const accessCheck = await pool.query(
      `SELECT n.*,
        CASE 
          WHEN n.user_id = $1 THEN 'owner'
          WHEN EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1) THEN 'collaborator'
          WHEN EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1) THEN 'shared'
          ELSE 'none'
        END as access_type
      FROM public.notes n
      WHERE n.id = $2
        AND (n.user_id = $1
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $1)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $1))`,
      [userId, id]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const note = accessCheck.rows[0];

    if (format === 'markdown') {
      // Simple HTML to Markdown conversion (basic)
      let markdown = `# ${note.title}\n\n`;
      markdown += `Created: ${new Date(note.created_at).toLocaleString()}\n`;
      markdown += `Updated: ${new Date(note.updated_at).toLocaleString()}\n\n`;
      markdown += `---\n\n`;
      
      // Basic HTML to Markdown (strip HTML tags for now, could use a library)
      const textContent = note.content.replace(/<[^>]*>/g, '').replace(/\n/g, '\n\n');
      markdown += textContent;

      res.setHeader('Content-Type', 'text/markdown');
      res.setHeader('Content-Disposition', `attachment; filename="${note.title.replace(/[^a-z0-9]/gi, '_')}.md"`);
      res.send(markdown);
    } else {
      // Return JSON format
      res.json({
        title: note.title,
        content: note.content,
        created_at: note.created_at,
        updated_at: note.updated_at,
      });
    }
  } catch (error) {
    logger.error('Export note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get all users (for adding collaborators/shares)
router.get('/users/search', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const { q } = req.query;
    
    // If query is empty or '*', return all users (up to 50)
    // Otherwise, search by name or email
    let result;
    const queryStr = typeof q === 'string' ? q : '';
    if (!queryStr || queryStr === '*' || queryStr.trim() === '') {
      result = await pool.query(
        `SELECT id, name, email, avatar
         FROM public.profiles
         ORDER BY name
         LIMIT 50`
      );
    } else {
      const searchQuery = `%${q}%`;
      result = await pool.query(
        `SELECT id, name, email, avatar
         FROM public.profiles
         WHERE name ILIKE $1 OR email ILIKE $1
         ORDER BY name
         LIMIT 50`,
        [searchQuery]
      );
    }

    res.json(result.rows);
  } catch (error) {
    logger.error('Search users error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE VERSIONING/HISTORY
// ============================================================================

// Get note versions
router.get('/:id/versions', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `SELECT nv.*, p.name as created_by_name, p.email as created_by_email
       FROM public.note_versions nv
       JOIN public.profiles p ON nv.created_by = p.id
       WHERE nv.note_id = $1
       ORDER BY nv.version_number DESC`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get note versions error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Restore note to a specific version
router.post('/:id/versions/:versionId/restore', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id, versionId } = req.params;

    // Check if user can edit
    const accessCheck = await pool.query(
      `SELECT n.user_id,
        EXISTS (
          SELECT 1 FROM public.note_collaborators nc 
          WHERE nc.note_id = n.id AND nc.user_id = $1 AND nc.can_edit = true
        ) as is_collaborator
      FROM public.notes n
      WHERE n.id = $2`,
      [userId, id]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const { user_id, is_collaborator } = accessCheck.rows[0];
    if (user_id !== userId && !is_collaborator) {
      return res.status(403).json({ error: 'You do not have permission to edit this note' });
    }

    // Get version
    const versionResult = await pool.query(
      'SELECT * FROM public.note_versions WHERE id = $1 AND note_id = $2',
      [versionId, id]
    );

    if (versionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Version not found' });
    }

    const version = versionResult.rows[0];

    // Create new version before restoring
    const currentNote = await pool.query('SELECT * FROM public.notes WHERE id = $1', [id]);
    if (currentNote.rows.length > 0) {
      const note = currentNote.rows[0];
      await pool.query(
        `INSERT INTO public.note_versions (note_id, title, content, version_number, created_by, change_summary)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [id, note.title, note.content, note.current_version, userId, 'Before restoring to version ' + version.version_number]
      );
    }

    // Restore to version
    const newVersion = version.version_number + 1;
    await pool.query(
      `UPDATE public.notes
       SET title = $1, content = $2, current_version = $3, updated_at = NOW()
       WHERE id = $4`,
      [version.title, version.content, newVersion, id]
    );

    // Create version record for the restore
    await pool.query(
      `INSERT INTO public.note_versions (note_id, title, content, version_number, created_by, change_summary)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, version.title, version.content, newVersion, userId, 'Restored from version ' + version.version_number]
    );

    res.json({ message: 'Note restored successfully' });
  } catch (error) {
    logger.error('Restore version error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE LINKING (WIKI-STYLE)
// ============================================================================

// Get linked notes
router.get('/:id/links', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    // Get outgoing links (notes this note links to)
    const outgoingResult = await pool.query(
      `SELECT nl.*, n.title as target_title
       FROM public.note_links nl
       JOIN public.notes n ON nl.target_note_id = n.id
       WHERE nl.source_note_id = $1`,
      [id]
    );

    // Get incoming links (notes that link to this note)
    const incomingResult = await pool.query(
      `SELECT nl.*, n.title as source_title
       FROM public.note_links nl
       JOIN public.notes n ON nl.source_note_id = n.id
       WHERE nl.target_note_id = $1`,
      [id]
    );

    res.json({
      outgoing: outgoingResult.rows,
      incoming: incomingResult.rows,
    });
  } catch (error) {
    logger.error('Get note links error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create note link
router.post('/:id/links', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { target_note_id, link_text } = req.body;

    if (!target_note_id) {
      return res.status(400).json({ error: 'target_note_id is required' });
    }

    // Check if user can edit source note
    const sourceCheck = await pool.query(
      `SELECT n.user_id,
        EXISTS (
          SELECT 1 FROM public.note_collaborators nc 
          WHERE nc.note_id = n.id AND nc.user_id = $1 AND nc.can_edit = true
        ) as is_collaborator
      FROM public.notes n
      WHERE n.id = $2`,
      [userId, id]
    );

    if (sourceCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Source note not found' });
    }

    const { user_id, is_collaborator } = sourceCheck.rows[0];
    if (user_id !== userId && !is_collaborator) {
      return res.status(403).json({ error: 'You do not have permission to edit this note' });
    }

    // Check if target note exists
    const targetCheck = await pool.query('SELECT id FROM public.notes WHERE id = $1', [target_note_id]);
    if (targetCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Target note not found' });
    }

    if (id === target_note_id) {
      return res.status(400).json({ error: 'Cannot link note to itself' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_links (source_note_id, target_note_id, link_text)
       VALUES ($1, $2, $3)
       ON CONFLICT (source_note_id, target_note_id) DO UPDATE SET link_text = $3
       RETURNING *`,
      [id, target_note_id, link_text || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create note link error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete note link
router.delete('/:id/links/:linkId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id, linkId } = req.params;

    // Check if user can edit
    const accessCheck = await pool.query(
      `SELECT n.user_id,
        EXISTS (
          SELECT 1 FROM public.note_collaborators nc 
          WHERE nc.note_id = n.id AND nc.user_id = $1 AND nc.can_edit = true
        ) as is_collaborator
      FROM public.notes n
      WHERE n.id = $2`,
      [userId, id]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const { user_id, is_collaborator } = accessCheck.rows[0];
    if (user_id !== userId && !is_collaborator) {
      return res.status(403).json({ error: 'You do not have permission to edit this note' });
    }

    const result = await pool.query(
      'DELETE FROM public.note_links WHERE id = $1 AND source_note_id = $2 RETURNING *',
      [linkId, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Link not found' });
    }

    res.json({ message: 'Link deleted successfully' });
  } catch (error) {
    logger.error('Delete note link error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE CATEGORIES/FOLDERS
// ============================================================================

// Get all categories for user
router.get('/categories/list', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;

    // Check if table exists
    try {
      const tableCheck = await pool.query(`
        SELECT EXISTS (
          SELECT FROM information_schema.tables 
          WHERE table_schema = 'public' 
          AND table_name = 'note_categories'
        )
      `);

      if (!tableCheck.rows[0].exists) {
        // Return empty array if table doesn't exist
        return res.json([]);
      }

      const result = await pool.query(
        `SELECT * FROM public.note_categories
         WHERE user_id = $1
         ORDER BY name`,
        [userId]
      );

      res.json(result.rows);
    } catch (tableError) {
      // If table doesn't exist or query fails, return empty array
      logger.warn('Note categories table may not exist yet', { error: (tableError as any)?.message });
      return res.json([]);
    }
  } catch (error) {
    logger.error('Get categories error:', { error: (error as any).message, stack: (error as any).stack });
    // Return empty array instead of error to prevent UI issues
    res.json([]);
  }
});

// Create category
router.post('/categories', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { name, parent_category_id, color, icon } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Name is required' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_categories (name, user_id, parent_category_id, color, icon)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [name, userId, parent_category_id || null, color || null, icon || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create category error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update category
router.put('/categories/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { name, parent_category_id, color, icon } = req.body;

    const result = await pool.query(
      `UPDATE public.note_categories
       SET name = COALESCE($1, name),
           parent_category_id = $2,
           color = COALESCE($3, color),
           icon = COALESCE($4, icon),
           updated_at = NOW()
       WHERE id = $5 AND user_id = $6
       RETURNING *`,
      [name, parent_category_id, color, icon, id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update category error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete category
router.delete('/categories/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    const result = await pool.query(
      'DELETE FROM public.note_categories WHERE id = $1 AND user_id = $2 RETURNING *',
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Category not found' });
    }

    res.json({ message: 'Category deleted successfully' });
  } catch (error) {
    logger.error('Delete category error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE REMINDERS
// ============================================================================

// Get note reminders
router.get('/:id/reminders', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `SELECT * FROM public.note_reminders
       WHERE note_id = $1 AND user_id = $2
       ORDER BY reminder_date ASC`,
      [id, userId]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get note reminders error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create reminder
router.post('/:id/reminders', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { reminder_date, reminder_message } = req.body;

    if (!reminder_date) {
      return res.status(400).json({ error: 'reminder_date is required' });
    }

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_reminders (note_id, user_id, reminder_date, reminder_message, created_by)
       VALUES ($1, $2, $3, $4, $2)
       RETURNING *`,
      [id, userId, reminder_date, reminder_message || null]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    logger.error('Create reminder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update reminder
router.put('/reminders/:reminderId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { reminderId } = req.params;
    const { reminder_date, reminder_message, is_completed } = req.body;

    const result = await pool.query(
      `UPDATE public.note_reminders
       SET reminder_date = COALESCE($1, reminder_date),
           reminder_message = COALESCE($2, reminder_message),
           is_completed = COALESCE($3, is_completed),
           completed_at = CASE WHEN $3 = true THEN NOW() ELSE completed_at END
       WHERE id = $4 AND user_id = $5
       RETURNING *`,
      [reminder_date, reminder_message, is_completed, reminderId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Update reminder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete reminder
router.delete('/reminders/:reminderId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { reminderId } = req.params;

    const result = await pool.query(
      'DELETE FROM public.note_reminders WHERE id = $1 AND user_id = $2 RETURNING *',
      [reminderId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Reminder not found' });
    }

    res.json({ message: 'Reminder deleted successfully' });
  } catch (error) {
    logger.error('Delete reminder error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE ATTACHMENTS
// ============================================================================

// Get note attachments
router.get('/:id/attachments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `SELECT na.*, p.name as uploaded_by_name, p.email as uploaded_by_email
       FROM public.note_attachments na
       JOIN public.profiles p ON na.uploaded_by = p.id
       WHERE na.note_id = $1
       ORDER BY na.uploaded_at DESC`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get note attachments error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete attachment (file deletion handled by uploads route)
router.delete('/attachments/:attachmentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { attachmentId } = req.params;

    // Check if user has access to the note
    const attachmentCheck = await pool.query(
      `SELECT na.* FROM public.note_attachments na
       JOIN public.notes n ON na.note_id = n.id
       WHERE na.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2 AND nc.can_edit = true))`,
      [attachmentId, userId]
    );

    if (attachmentCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Attachment not found or access denied' });
    }

    const result = await pool.query(
      'DELETE FROM public.note_attachments WHERE id = $1 RETURNING *',
      [attachmentId]
    );

    res.json({ message: 'Attachment deleted successfully', file_path: result.rows[0].file_path });
  } catch (error) {
    logger.error('Delete attachment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE COMMENTS/THREADS
// ============================================================================

// Get note comments
router.get('/:id/comments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `SELECT nc.*, p.name as user_name, p.email as user_email, p.avatar as user_avatar
       FROM public.note_comments nc
       JOIN public.profiles p ON nc.user_id = p.id
       WHERE nc.note_id = $1 AND nc.is_deleted = false
       ORDER BY nc.created_at ASC`,
      [id]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Get note comments error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create comment
router.post('/:id/comments', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { content, parent_comment_id } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    // Check access
    const accessCheck = await pool.query(
      `SELECT id FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const result = await pool.query(
      `INSERT INTO public.note_comments (note_id, user_id, content, parent_comment_id)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [id, userId, content, parent_comment_id || null]
    );

    // Get comment with user info
    const commentWithUser = await pool.query(
      `SELECT nc.*, p.name as user_name, p.email as user_email, p.avatar as user_avatar
       FROM public.note_comments nc
       JOIN public.profiles p ON nc.user_id = p.id
       WHERE nc.id = $1`,
      [result.rows[0].id]
    );

    res.status(201).json(commentWithUser.rows[0]);
  } catch (error) {
    logger.error('Create comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update comment
router.put('/comments/:commentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { commentId } = req.params;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Content is required' });
    }

    const result = await pool.query(
      `UPDATE public.note_comments
       SET content = $1, updated_at = NOW(), is_edited = true
       WHERE id = $2 AND user_id = $3
       RETURNING *`,
      [content, commentId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    // Get comment with user info
    const commentWithUser = await pool.query(
      `SELECT nc.*, p.name as user_name, p.email as user_email, p.avatar as user_avatar
       FROM public.note_comments nc
       JOIN public.profiles p ON nc.user_id = p.id
       WHERE nc.id = $1`,
      [commentId]
    );

    res.json(commentWithUser.rows[0]);
  } catch (error) {
    logger.error('Update comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete comment
router.delete('/comments/:commentId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { commentId } = req.params;

    const result = await pool.query(
      `UPDATE public.note_comments
       SET is_deleted = true, updated_at = NOW()
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [commentId, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    res.json({ message: 'Comment deleted successfully' });
  } catch (error) {
    logger.error('Delete comment error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE DUPLICATION
// ============================================================================

// Duplicate note
router.post('/:id/duplicate', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { title } = req.body;

    // Check access
    const accessCheck = await pool.query(
      `SELECT * FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [id, userId]
    );

    if (accessCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found or access denied' });
    }

    const originalNote = accessCheck.rows[0];

    // Create duplicate
    const duplicateResult = await pool.query(
      `INSERT INTO public.notes (title, content, user_id, is_private, project_id, task_id, category_id, source_note_id, duplicated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
       RETURNING *`,
      [
        title || `${originalNote.title} (Copy)`,
        originalNote.content,
        userId,
        originalNote.is_private,
        originalNote.project_id,
        originalNote.task_id,
        originalNote.category_id,
        id
      ]
    );

    const duplicateId = duplicateResult.rows[0].id;

    // Copy tags
    const tagsResult = await pool.query(
      'SELECT tag_name FROM public.note_tags WHERE note_id = $1',
      [id]
    );
    for (const tag of tagsResult.rows) {
      await pool.query(
        'INSERT INTO public.note_tags (note_id, tag_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [duplicateId, tag.tag_name]
      );
    }

    res.status(201).json(duplicateResult.rows[0]);
  } catch (error) {
    logger.error('Duplicate note error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// NOTE MERGING
// ============================================================================

// Merge notes
router.post('/:id/merge', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { id } = req.params;
    const { source_note_id, merge_notes } = req.body;

    if (!source_note_id) {
      return res.status(400).json({ error: 'source_note_id is required' });
    }

    if (id === source_note_id) {
      return res.status(400).json({ error: 'Cannot merge note with itself' });
    }

    // Check if user can edit target note
    const targetCheck = await pool.query(
      `SELECT n.user_id,
        EXISTS (
          SELECT 1 FROM public.note_collaborators nc 
          WHERE nc.note_id = n.id AND nc.user_id = $1 AND nc.can_edit = true
        ) as is_collaborator
      FROM public.notes n
      WHERE n.id = $2`,
      [userId, id]
    );

    if (targetCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Target note not found' });
    }

    const { user_id, is_collaborator } = targetCheck.rows[0];
    if (user_id !== userId && !is_collaborator) {
      return res.status(403).json({ error: 'You do not have permission to edit the target note' });
    }

    // Check access to source note
    const sourceCheck = await pool.query(
      `SELECT * FROM public.notes n
       WHERE n.id = $1
         AND (n.user_id = $2
         OR EXISTS (SELECT 1 FROM public.note_collaborators nc WHERE nc.note_id = n.id AND nc.user_id = $2)
         OR EXISTS (SELECT 1 FROM public.note_shares ns WHERE ns.note_id = n.id AND ns.user_id = $2))`,
      [source_note_id, userId]
    );

    if (sourceCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Source note not found or access denied' });
    }

    const sourceNote = sourceCheck.rows[0];
    const targetNote = await pool.query('SELECT * FROM public.notes WHERE id = $1', [id]);
    const target = targetNote.rows[0];

    // Merge content
    const mergedContent = `${target.content}\n\n---\n\n## Merged from: ${sourceNote.title}\n\n${sourceNote.content}`;

    // Update target note
    await pool.query(
      `UPDATE public.notes
       SET content = $1, updated_at = NOW()
       WHERE id = $2`,
      [mergedContent, id]
    );

    // Create merge record
    await pool.query(
      `INSERT INTO public.note_merges (target_note_id, source_note_id, merged_by, merge_notes)
       VALUES ($1, $2, $3, $4)`,
      [id, source_note_id, userId, merge_notes || null]
    );

    // Copy tags from source to target
    const sourceTags = await pool.query(
      'SELECT tag_name FROM public.note_tags WHERE note_id = $1',
      [source_note_id]
    );
    for (const tag of sourceTags.rows) {
      await pool.query(
        'INSERT INTO public.note_tags (note_id, tag_name) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [id, tag.tag_name]
      );
    }

    // Delete source note (only if user owns it)
    if (sourceNote.user_id === userId) {
      await pool.query('DELETE FROM public.notes WHERE id = $1', [source_note_id]);
    }

    res.json({ message: 'Notes merged successfully' });
  } catch (error) {
    logger.error('Merge notes error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ============================================================================
// UPDATE NOTE CREATE/UPDATE TO HANDLE VERSIONING
// ============================================================================

// We need to modify the existing POST and PUT routes to create versions
// This will be done by updating the existing routes above

export default router;

