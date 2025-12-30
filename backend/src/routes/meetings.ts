import express, { Response } from 'express';
import { pool } from '../config/database';
import { authenticate, AuthRequest } from '../middleware/auth';
import { getIoInstance } from '../utils/socket';
import { v4 as uuidv4 } from 'uuid';
import { verifyMeetingAccess, verifyMeetingOwnership } from '../utils/authorization';
import { validate, createMeetingSchema, updateMeetingSchema, meetingIdSchema } from '../middleware/validation';
import { logger } from '../utils/logger';

const router = express.Router();

// Generate unique Jitsi room name
const generateJitsiRoomName = (title: string): string => {
  const slug = title.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);
  const random = uuidv4().substring(0, 8);
  return `${slug}-${random}`;
};

// Get all meetings
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { includeRelated } = req.query;
    
    const limit = Math.min(parseInt(req.query.limit as string) || 100, 500); // Max 500
    const offset = parseInt(req.query.offset as string) || 0;
    
    // Get meetings where user is organizer or participant
    const meetingsResult = await pool.query(
      `SELECT DISTINCT m.*
       FROM public.meetings m
       LEFT JOIN public.meeting_participants mp ON m.id = mp.meeting_id
       WHERE m.organizer_id = $1 OR mp.user_id = $1
       ORDER BY m.scheduled_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );
    
    // Get total count
    const countResult = await pool.query(
      `SELECT COUNT(DISTINCT m.id)
       FROM public.meetings m
       LEFT JOIN public.meeting_participants mp ON m.id = mp.meeting_id
       WHERE m.organizer_id = $1 OR mp.user_id = $1`,
      [userId]
    );
    const total = parseInt(countResult.rows[0].count);
    
    const meetings = meetingsResult.rows;
    const meetingIds = meetings.map(m => m.id);
    
    if (includeRelated === 'true') {
      if (meetingIds.length === 0) {
        return res.json({ meetings: [], participants: [], notes: [], documents: [] });
      }
      
      // Batch fetch all related data
      const [participantsResult, notesResult, documentsResult] = await Promise.all([
        pool.query(
          `SELECT mp.*, 
                  COALESCE(p.name, u.email, 'Unknown User') as name,
                  COALESCE(p.email, u.email, '') as email,
                  COALESCE(p.avatar, '') as avatar
           FROM public.meeting_participants mp
           LEFT JOIN public.profiles p ON mp.user_id = p.id
           LEFT JOIN public.users u ON mp.user_id = u.id
           WHERE mp.meeting_id = ANY($1::uuid[])
           ORDER BY mp.created_at ASC`,
          [meetingIds]
        ),
        pool.query(
          'SELECT * FROM public.meeting_notes WHERE meeting_id = ANY($1::uuid[]) ORDER BY created_at DESC',
          [meetingIds]
        ),
        pool.query(
          'SELECT * FROM public.meeting_documents WHERE meeting_id = ANY($1::uuid[]) ORDER BY uploaded_at DESC',
          [meetingIds]
        )
      ]);
      
      res.json({
        data: {
          meetings: meetings,
          participants: participantsResult.rows,
          notes: notesResult.rows,
          documents: documentsResult.rows,
        },
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + limit < total,
        },
      });
    } else {
      res.json({
        data: meetings,
        pagination: {
          total,
          limit,
          offset,
          hasMore: offset + limit < total,
        },
      });
    }
  } catch (error) {
    logger.error('Get meetings error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get meeting by ID
router.get('/:id', authenticate, validate({ params: meetingIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    
    // Verify access
    const hasAccess = await verifyMeetingAccess(userId, id);
    if (!hasAccess) {
      return res.status(403).json({ error: 'Not authorized' });
    }

    const result = await pool.query(
      'SELECT * FROM public.meetings WHERE id = $1',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    res.json(result.rows[0]);
  } catch (error) {
    logger.error('Get meeting error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Create meeting
router.post('/', authenticate, validate({ body: createMeetingSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const userId = req.user!.userId;
    const {
      title,
      objective,
      scheduled_at,
      expected_duration_minutes,
      project_id,
      jitsi_server_url,
      participant_ids,
    } = req.body;

    // Validate scheduled_at is in the future
    const scheduledDate = new Date(scheduled_at);
    if (scheduledDate < new Date()) {
      return res.status(400).json({ error: 'scheduled_at must be in the future' });
    }

    const jitsiRoomName = generateJitsiRoomName(title);

    // Validate project_id if provided (check if it exists)
    let validProjectId = null;
    if (project_id) {
      const projectCheck = await pool.query(
        'SELECT id FROM public.projects WHERE id = $1',
        [project_id]
      );
      if (projectCheck.rows.length > 0) {
        validProjectId = project_id;
      } else {
        logger.warn(`Project ${project_id} does not exist in backend, creating meeting without project`);
        // Continue without project_id if it doesn't exist
      }
    }

    const meetingResult = await pool.query(
      `INSERT INTO public.meetings (
        title, objective, scheduled_at, expected_duration_minutes, 
        status, organizer_id, project_id, jitsi_room_name, jitsi_server_url,
        created_at, updated_at
      )
      VALUES ($1, $2, $3, $4, 'scheduled', $5, $6, $7, $8, NOW(), NOW())
      RETURNING *`,
      [
        title,
        objective || null,
        scheduled_at,
        expected_duration_minutes || 60,
        userId,
        validProjectId,
        jitsiRoomName,
        jitsi_server_url || null,
      ]
    );

    const meeting = meetingResult.rows[0];

    // Emit realtime update for new meeting
    const io = getIoInstance();
    if (io) {
      io.emit('meeting:created', {
        meetingId: meeting.id,
        meeting: meeting
      });
    }

    // Add participants (skip if user doesn't exist in backend)
    if (participant_ids && participant_ids.length > 0) {
      for (const participantUserId of participant_ids) {
        try {
          // Check if user exists in backend
          const userCheck = await pool.query(
            'SELECT id FROM public.users WHERE id = $1',
            [participantUserId]
          );

          if (userCheck.rows.length > 0) {
            await pool.query(
              `INSERT INTO public.meeting_participants (meeting_id, user_id, is_required, created_at)
               VALUES ($1, $2, $3, NOW())
               ON CONFLICT (meeting_id, user_id) DO NOTHING`,
              [meeting.id, participantUserId, false]
            );
          } else {
            logger.warn(`Participant user ${participantUserId} does not exist in backend, skipping`);
          }
        } catch (error: any) {
          // Log but don't fail the meeting creation if participant insertion fails
          logger.error(`Failed to add participant ${participantUserId}:`, error.message);
        }
      }
    }

    res.status(201).json(meeting);
  } catch (error: any) {
    logger.error('Create meeting error:', { error: (error as any).message, stack: (error as any).stack });
    const errorMessage = error.message || 'Internal server error';
    const errorCode = error.code;
    
    // Handle specific database errors
    if (errorCode === '23505') { // Unique violation
      return res.status(409).json({ error: 'A meeting with this Jitsi room name already exists' });
    }
    if (errorCode === '23503') { // Foreign key violation
      return res.status(400).json({ error: 'Invalid organizer_id or project_id' });
    }
    
    logger.error('Error details:', { message: errorMessage, code: errorCode, stack: (error as any).stack });
    // In production, don't expose stack traces
    const isDevelopment = process.env.NODE_ENV !== 'production';
    res.status(500).json({ 
      error: 'Internal server error',
      ...(isDevelopment && { details: errorMessage, code: errorCode })
    });
  }
});

// Update meeting
router.put('/:id', authenticate, validate({ params: updateMeetingSchema.params, body: updateMeetingSchema.body }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;
    const {
      title,
      objective,
      scheduled_at,
      expected_duration_minutes,
      status,
      started_at,
      ended_at,
      whiteboard_snapshot_id,
    } = req.body;

    // Verify ownership (only organizer can update)
    const isOwner = await verifyMeetingOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Only the organizer can update this meeting' });
    }

    const updates: string[] = [];
    const values: any[] = [];
    let paramCount = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramCount++}`);
      values.push(title);
    }
    if (objective !== undefined) {
      updates.push(`objective = $${paramCount++}`);
      values.push(objective);
    }
    if (scheduled_at !== undefined) {
      updates.push(`scheduled_at = $${paramCount++}`);
      values.push(scheduled_at);
    }
    if (expected_duration_minutes !== undefined) {
      updates.push(`expected_duration_minutes = $${paramCount++}`);
      values.push(expected_duration_minutes);
    }
    if (status !== undefined) {
      updates.push(`status = $${paramCount++}`);
      values.push(status);
    }
    if (started_at !== undefined) {
      updates.push(`started_at = $${paramCount++}`);
      values.push(started_at);
    }
    if (ended_at !== undefined) {
      updates.push(`ended_at = $${paramCount++}`);
      values.push(ended_at);
    }
    if (whiteboard_snapshot_id !== undefined) {
      updates.push(`whiteboard_snapshot_id = $${paramCount++}`);
      values.push(whiteboard_snapshot_id);
    }

    updates.push(`updated_at = NOW()`);
    values.push(id);

    const result = await pool.query(
      `UPDATE public.meetings SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    const updatedMeeting = result.rows[0];
    
    // Emit realtime update
    const io = getIoInstance();
    if (io) {
      io.emit('meeting:updated', {
        meetingId: id,
        meeting: updatedMeeting
      });
    }

    res.json(updatedMeeting);
  } catch (error) {
    logger.error('Update meeting error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Start meeting
router.post('/:id/start', authenticate, validate({ params: meetingIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await pool.query(
      `UPDATE public.meetings 
       SET status = 'active', started_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND organizer_id = $2
       RETURNING *`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found or you are not the organizer' });
    }

    const meeting = result.rows[0];
    
    // Emit realtime update
    const io = getIoInstance();
    if (io) {
      io.emit('meeting:updated', {
        meetingId: id,
        status: 'active',
        startedAt: meeting.started_at,
        meeting: meeting
      });
    }

    res.json(meeting);
  } catch (error) {
    logger.error('Start meeting error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Finish meeting
router.post('/:id/finish', authenticate, validate({ params: meetingIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    const result = await pool.query(
      `UPDATE public.meetings 
       SET status = 'finished', ended_at = NOW(), updated_at = NOW()
       WHERE id = $1 AND organizer_id = $2
       RETURNING *`,
      [id, userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found or you are not the organizer' });
    }

    const meeting = result.rows[0];
    
    // Emit realtime update
    const io = getIoInstance();
    if (io) {
      io.emit('meeting:updated', {
        meetingId: id,
        status: 'finished',
        endedAt: meeting.ended_at,
        meeting: meeting
      });
    }

    res.json(meeting);
  } catch (error) {
    logger.error('Finish meeting error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Delete meeting
router.delete('/:id', authenticate, validate({ params: meetingIdSchema.params }), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params;
    const userId = req.user!.userId;

    // Verify ownership
    const isOwner = await verifyMeetingOwnership(userId, id);
    if (!isOwner) {
      return res.status(403).json({ error: 'Only the organizer can delete this meeting' });
    }

    const result = await pool.query(
      'DELETE FROM public.meetings WHERE id = $1 RETURNING id',
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Meeting not found' });
    }

    // Emit realtime update
    const io = getIoInstance();
    if (io) {
      io.emit('meeting:deleted', {
        meetingId: id
      });
    }

    res.json({ message: 'Meeting deleted successfully' });
  } catch (error) {
    logger.error('Delete meeting error:', { error: (error as any).message, stack: (error as any).stack });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;

