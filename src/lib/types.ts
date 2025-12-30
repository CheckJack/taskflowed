export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type NotificationType = 'task-assigned' | 'status-update' | 'deadline-approaching' | 'deadline-passed';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar: string;
}

export interface Project {
  id: string;
  name: string;
  description: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  projectId: string;
  deadline: Date;
  createdAt: Date;
  order: number;
}

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeId: string | null;
  milestoneId: string;
  projectId: string;
  deadline: Date;
  createdAt: Date;
  updatedAt: Date;
  estimatedHours: number | null;
  actualHours: number | null;
  order: number;
  startDate?: Date;
  isRecurring?: boolean;
  recurrencePattern?: 'daily' | 'weekly' | 'monthly' | 'yearly';
  recurrenceInterval?: number;
  recurrenceEndDate?: Date;
  recurrenceCount?: number;
  parentTaskId?: string;
  nextOccurrenceDate?: Date;
}

export interface TaskDependency {
  id: string;
  taskId: string;
  dependsOnTaskId: string;
  dependencyType: 'blocks' | 'precedes' | 'related';
  dependsOnTitle?: string;
  dependsOnStatus?: TaskStatus;
  createdAt: Date;
}

export interface TaskComment {
  id: string;
  taskId: string;
  userId: string;
  userName?: string;
  userAvatar?: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface TaskAttachment {
  id: string;
  taskId: string;
  userId: string;
  userName?: string;
  fileName: string;
  originalFileName: string;
  filePath: string;
  fileSize: number;
  fileType: string;
  uploadedAt: Date;
}

export interface TaskTemplate {
  id: string;
  name: string;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours?: number;
  userId?: string;
  isPublic: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  userId: string;
  taskId?: string;
  read: boolean;
  createdAt: Date;
}

export type MeetingStatus = 'scheduled' | 'active' | 'finished';

export interface Meeting {
  id: string;
  title: string;
  objective?: string;
  scheduledAt: Date;
  expectedDurationMinutes: number;
  status: MeetingStatus;
  organizerId: string;
  projectId?: string;
  jitsiRoomName: string;
  jitsiServerUrl?: string;
  startedAt?: Date;
  endedAt?: Date;
  whiteboardSnapshotId?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface MeetingParticipant {
  id: string;
  meetingId: string;
  userId: string;
  isRequired: boolean;
  createdAt: Date;
}

export interface MeetingNote {
  id: string;
  meetingId: string;
  userId: string;
  content: string;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MeetingDocument {
  id: string;
  meetingId: string;
  userId: string;
  documentName: string;
  originalFileName: string;
  filePath: string;
  fileSize: number;
  fileType: string;
  uploadedAt: Date;
}
