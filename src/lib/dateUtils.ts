import { differenceInDays, isPast, isToday, isTomorrow, format } from 'date-fns';
import { Task } from './types';

export function getDeadlineStatus(deadline: Date, taskStatus: string): 'overdue' | 'urgent' | 'warning' | 'normal' {
  if (taskStatus === 'done') return 'normal';
  
  const now = new Date();
  const daysUntil = differenceInDays(deadline, now);
  
  if (isPast(deadline) && !isToday(deadline)) return 'overdue';
  if (isToday(deadline) || isTomorrow(deadline)) return 'urgent';
  if (daysUntil <= 3) return 'warning';
  return 'normal';
}

export function formatDeadline(deadline: Date): string {
  if (isToday(deadline)) return 'Today';
  if (isTomorrow(deadline)) return 'Tomorrow';
  
  const daysUntil = differenceInDays(deadline, new Date());
  
  if (daysUntil < 0) {
    const daysPast = Math.abs(daysUntil);
    return `${daysPast} day${daysPast > 1 ? 's' : ''} overdue`;
  }
  
  if (daysUntil <= 7) {
    return `${daysUntil} day${daysUntil > 1 ? 's' : ''} left`;
  }
  
  return format(deadline, 'MMM d, yyyy');
}

export function getTaskProgress(tasks: Task[]): { total: number; done: number; inProgress: number; todo: number } {
  const total = tasks.length;
  const done = tasks.filter(t => t.status === 'done').length;
  const inProgress = tasks.filter(t => t.status === 'in-progress').length;
  const todo = tasks.filter(t => t.status === 'todo').length;
  
  return { total, done, inProgress, todo };
}

export function getMilestoneProgress(tasks: Task[]): number {
  if (tasks.length === 0) return 0;
  const done = tasks.filter(t => t.status === 'done').length;
  return Math.round((done / tasks.length) * 100);
}
