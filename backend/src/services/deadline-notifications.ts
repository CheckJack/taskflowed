import { pool } from '../config/database';
import { differenceInHours, isPast, isFuture } from 'date-fns';
import { getIoInstance } from '../utils/socket';
import { emitNotification } from './realtime';
import { logger } from '../utils/logger';

interface Task {
  id: string;
  title: string;
  deadline: Date;
  status: string;
  assignee_id: string | null;
  user_id: string;
}

/**
 * Check tasks for approaching or passed deadlines and create notifications
 */
export async function checkDeadlineNotifications(): Promise<void> {
  try {
    logger.debug('Deadline notification check started');

    // Get all tasks that are not done
    const tasksResult = await pool.query(
      `SELECT id, title, deadline, status, assignee_id, user_id 
       FROM public.tasks 
       WHERE status != 'done' 
       AND deadline IS NOT NULL`
    );

    const tasks: Task[] = tasksResult.rows.map((row: any) => ({
      id: row.id,
      title: row.title,
      deadline: new Date(row.deadline),
      status: row.status,
      assignee_id: row.assignee_id,
      user_id: row.user_id,
    }));

    let approachingCount = 0;
    let passedCount = 0;

    for (const task of tasks) {
      const now = new Date();
      const hoursUntilDeadline = differenceInHours(task.deadline, now);
      const isDeadlinePassed = isPast(task.deadline) && !isFuture(task.deadline);

      // Check if deadline has passed (within last 24 hours to avoid duplicates)
      if (isDeadlinePassed && hoursUntilDeadline >= -24) {
        // Check if notification already exists for this task and deadline-passed type
        const existingNotification = await pool.query(
          `SELECT id FROM public.notifications 
           WHERE task_id = $1 
           AND type = 'deadline-passed' 
           AND created_at > NOW() - INTERVAL '1 day'`,
          [task.id]
        );

        if (existingNotification.rows.length === 0) {
          // Create notification for task owner or assignee
          const userId = task.assignee_id || task.user_id;

          const result = await pool.query(
            `INSERT INTO public.notifications (type, title, message, user_id, task_id, read, created_at)
             VALUES ($1, $2, $3, $4, $5, false, NOW())
             RETURNING *`,
            [
              'deadline-passed',
              'Deadline missed',
              `"${task.title}" deadline has passed`,
              userId,
              task.id,
            ]
          );

          // Emit realtime notification via Socket.io
          const io = getIoInstance();
          if (io && result.rows[0]) {
            emitNotification(io, userId, result.rows[0]);
          }

          passedCount++;
          logger.debug('Created deadline-passed notification', { taskId: task.id, taskTitle: task.title });
        }
      }
      // Check if deadline is approaching (within 48 hours and not passed)
      else if (hoursUntilDeadline <= 48 && hoursUntilDeadline > 0) {
        // Check if notification already exists for this task and deadline-approaching type
        const existingNotification = await pool.query(
          `SELECT id FROM public.notifications 
           WHERE task_id = $1 
           AND type = 'deadline-approaching' 
           AND created_at > NOW() - INTERVAL '1 day'`,
          [task.id]
        );

        if (existingNotification.rows.length === 0) {
          // Create notification for task owner or assignee
          const userId = task.assignee_id || task.user_id;
          const daysUntilDeadline = Math.ceil(hoursUntilDeadline / 24);

          const result = await pool.query(
            `INSERT INTO public.notifications (type, title, message, user_id, task_id, read, created_at)
             VALUES ($1, $2, $3, $4, $5, false, NOW())
             RETURNING *`,
            [
              'deadline-approaching',
              'Deadline approaching',
              `"${task.title}" is due in ${daysUntilDeadline} day${daysUntilDeadline !== 1 ? 's' : ''}`,
              userId,
              task.id,
            ]
          );

          // Emit realtime notification via Socket.io
          const io = getIoInstance();
          if (io && result.rows[0]) {
            emitNotification(io, userId, result.rows[0]);
          }

          approachingCount++;
          logger.debug('Created deadline-approaching notification', { taskId: task.id, taskTitle: task.title });
        }
      }
    }

    logger.info('Deadline notification check complete', { 
      approachingCount, 
      passedCount, 
      totalCreated: approachingCount + passedCount 
    });
  } catch (error) {
    logger.error('Error checking deadlines', { error: (error as any)?.message, stack: (error as any)?.stack });
  }
}

/**
 * Start the deadline notification scheduler
 * Runs every hour by default
 */
export function startDeadlineNotificationScheduler(intervalMinutes: number = 60): NodeJS.Timeout {
  logger.info('Deadline notification scheduler started', { intervalMinutes });

  // Run immediately on start
  checkDeadlineNotifications();

  // Then run on interval
  const interval = setInterval(() => {
    checkDeadlineNotifications();
  }, intervalMinutes * 60 * 1000);

  return interval;
}
