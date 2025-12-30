import { pool } from '../config/database';

/**
 * Verify that a user owns a project
 */
export async function verifyProjectOwnership(
  userId: string,
  projectId: string
): Promise<boolean> {
  const result = await pool.query(
    'SELECT user_id FROM public.projects WHERE id = $1',
    [projectId]
  );
  return result.rows.length > 0 && result.rows[0].user_id === userId;
}

/**
 * Verify that a user owns a task (either directly or through project ownership)
 */
export async function verifyTaskOwnership(
  userId: string,
  taskId: string
): Promise<boolean> {
  const result = await pool.query(
    `SELECT t.user_id, p.user_id as project_owner_id
     FROM public.tasks t
     LEFT JOIN public.projects p ON t.project_id = p.id
     WHERE t.id = $1`,
    [taskId]
  );
  
  if (result.rows.length === 0) {
    return false;
  }
  
  const task = result.rows[0];
  return task.user_id === userId || task.project_owner_id === userId;
}

/**
 * Verify that a user owns a milestone (through project ownership)
 */
export async function verifyMilestoneOwnership(
  userId: string,
  milestoneId: string
): Promise<boolean> {
  const result = await pool.query(
    `SELECT p.user_id
     FROM public.milestones m
     JOIN public.projects p ON m.project_id = p.id
     WHERE m.id = $1`,
    [milestoneId]
  );
  
  return result.rows.length > 0 && result.rows[0].user_id === userId;
}

/**
 * Verify that a user has access to a meeting (is organizer or participant)
 */
export async function verifyMeetingAccess(
  userId: string,
  meetingId: string
): Promise<boolean> {
  const result = await pool.query(
    `SELECT organizer_id
     FROM public.meetings
     WHERE id = $1`,
    [meetingId]
  );
  
  if (result.rows.length === 0) {
    return false;
  }
  
  // Check if user is organizer
  if (result.rows[0].organizer_id === userId) {
    return true;
  }
  
  // Check if user is a participant
  const participantResult = await pool.query(
    'SELECT 1 FROM public.meeting_participants WHERE meeting_id = $1 AND user_id = $2',
    [meetingId, userId]
  );
  
  return participantResult.rows.length > 0;
}

/**
 * Verify that a user is the organizer of a meeting
 */
export async function verifyMeetingOwnership(
  userId: string,
  meetingId: string
): Promise<boolean> {
  const result = await pool.query(
    'SELECT organizer_id FROM public.meetings WHERE id = $1',
    [meetingId]
  );
  
  return result.rows.length > 0 && result.rows[0].organizer_id === userId;
}

/**
 * Verify that a user has access to a resource (through project ownership or explicit permission)
 */
export async function verifyResourceAccess(
  userId: string,
  resourceId: string,
  permission: 'view' | 'download' | 'edit' | 'delete' = 'view'
): Promise<boolean> {
  // First check if user owns the project that contains the resource
  const resourceResult = await pool.query(
    `SELECT pr.project_id, p.user_id as project_owner_id
     FROM public.project_resources pr
     JOIN public.projects p ON pr.project_id = p.id
     WHERE pr.id = $1`,
    [resourceId]
  );
  
  if (resourceResult.rows.length === 0) {
    return false;
  }
  
  const resource = resourceResult.rows[0];
  
  // Project owner has full access
  if (resource.project_owner_id === userId) {
    return true;
  }
  
  // Check for explicit permission
  // Build permission types array - 'delete' always grants access if permission is needed
  const permissionTypes = permission === 'delete' 
    ? ['view', 'download', 'edit', 'delete']
    : permission === 'edit'
    ? ['view', 'download', 'edit']
    : permission === 'download'
    ? ['view', 'download']
    : ['view'];
  
  const permResult = await pool.query(
    `SELECT * FROM public.project_resource_sharing_permissions 
     WHERE resource_id = $1 AND user_id = $2 
     AND (expires_at IS NULL OR expires_at > NOW())
     AND permission_type = ANY($3::text[])`,
    [resourceId, userId, permissionTypes]
  );
  
  return permResult.rows.length > 0;
}

