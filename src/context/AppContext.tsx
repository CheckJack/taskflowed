import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { api as apiClient } from '@/lib/api';
import { connectSocket, getSocket, disconnectSocket } from '@/lib/socket';
import { playNotificationSound, shouldPlaySound } from '@/lib/sound';
import { logger } from '@/lib/logger';

export type TaskStatus = 'todo' | 'in-progress' | 'done';
export type TaskPriority = 'low' | 'medium' | 'high';
export type NotificationType = 'task-assigned' | 'status-update' | 'deadline-approaching' | 'deadline-passed';
export type MeetingStatus = 'scheduled' | 'active' | 'finished';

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
  nextOccurrenceDate?: Date;
  parentTaskId?: string;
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

interface AppContextType {
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  notifications: Notification[];
  users: User[];
  currentUser: User | null;
  selectedProjectId: string | null;
  searchQuery: string;
  loading: boolean;
  meetings: Meeting[];
  meetingParticipants: MeetingParticipant[];
  meetingNotes: MeetingNote[];
  meetingDocuments: MeetingDocument[];
  setSelectedProjectId: (id: string | null) => void;
  setSearchQuery: (query: string) => void;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  reorderProjects: (sourceIndex: number, destIndex: number) => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => Promise<void>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (taskId: string) => Promise<void>;
  reorderTasks: (taskId: string, newStatus: TaskStatus, sourceIndex: number, destIndex: number, tasksInColumn: Task[]) => Promise<void>;
  addMilestone: (milestone: Omit<Milestone, 'id' | 'createdAt'>) => Promise<void>;
  deleteMilestone: (milestoneId: string) => Promise<void>;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt'>) => Promise<void>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  deleteAllReadNotifications: () => Promise<void>;
  unreadNotificationCount: number;
  filteredTasks: Task[];
  filteredMilestones: Milestone[];
  refreshData: () => Promise<void>;
  // Meeting functions
  createMeeting: (meeting: Omit<Meeting, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'jitsiRoomName'>, participantIds: string[]) => Promise<Meeting>;
  updateMeeting: (meetingId: string, updates: Partial<Meeting>) => Promise<void>;
  startMeeting: (meetingId: string) => Promise<void>;
  finishMeeting: (meetingId: string) => Promise<void>;
  deleteMeeting: (meetingId: string) => Promise<void>;
  addMeetingNote: (meetingId: string, content: string) => Promise<void>;
  updateMeetingNote: (noteId: string, content: string) => Promise<void>;
  uploadMeetingDocument: (meetingId: string, file: File, documentName: string) => Promise<void>;
  deleteMeetingDocument: (documentId: string) => Promise<void>;
  getMeetingById: (meetingId: string) => Meeting | undefined;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const { user, profile } = useAuth();
  const { toast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [meetingParticipants, setMeetingParticipants] = useState<MeetingParticipant[]>([]);
  const [meetingNotes, setMeetingNotes] = useState<MeetingNote[]>([]);
  const [meetingDocuments, setMeetingDocuments] = useState<MeetingDocument[]>([]);

  // Activity logging helper
  const logActivity = useCallback(async (
    action: string,
    entityType: string,
    entityId?: string | null,
    entityName?: string | null,
    details?: Record<string, any>
  ) => {
    if (!user) return;
    
    try {
      await apiClient.createActivityLog({
        action,
        entity_type: entityType,
        entity_id: entityId || undefined,
        entity_name: entityName || undefined,
        details: details || undefined
      });
    } catch (error) {
      logger.error('Failed to log activity', error);
    }
  }, [user]);

  const currentUser: User | null = profile ? {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    avatar: profile.avatar || profile.name.substring(0, 2).toUpperCase()
  } : null;

  // Ensure backend token exists when we have Supabase user
  const ensureBackendToken = useCallback(async () => {
    if (!user || !profile) return;
    
    // Check if we already have a backend token
    const existingToken = localStorage.getItem('auth_token');
    if (existingToken) {
      // Verify token is still valid
      try {
        await apiClient.getCurrentUser();
        return; // Token is valid
      } catch (error) {
        // Token invalid, clear it and get a new one
        localStorage.removeItem('auth_token');
      }
    }

    // Sync Supabase user to backend and get token
    try {
      await apiClient.syncSupabaseUser(user.id, user.email || profile.email, profile.name);
    } catch (error) {
      logger.error('Failed to sync Supabase user to backend', error);
    }
  }, [user, profile]);

  const fetchData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    // Ensure we have a backend token before fetching meetings
    await ensureBackendToken();

    try {
      // Fetch all data in parallel - ALL using backend API
      const [projectsRes, milestonesRes, tasksRes, notificationsData, profilesData, meetingsData] = await Promise.all([
        apiClient.getProjects().catch(() => ({ data: [], pagination: { total: 0, limit: 100, offset: 0, hasMore: false } })),
        apiClient.getMilestones().catch(() => ({ data: [], pagination: { total: 0, limit: 100, offset: 0, hasMore: false } })),
        apiClient.getTasks().catch(() => ({ data: [], pagination: { total: 0, limit: 100, offset: 0, hasMore: false } })),
        apiClient.getNotifications({ limit: 100 }).catch(() => ({ notifications: [], pagination: { total: 0, limit: 100, offset: 0, hasMore: false } })),
        apiClient.getProfiles().catch(() => []),
        apiClient.getMeetings(true).catch(() => ({ meetings: [], participants: [], notes: [], documents: [] })),
      ]);

      // Extract data from API responses (backend returns { data: [], pagination: {} } format)
      const projectsData = Array.isArray(projectsRes) ? projectsRes : (projectsRes.data || []);
      const milestonesData = Array.isArray(milestonesRes) ? milestonesRes : (milestonesRes.data || []);
      const tasksData = Array.isArray(tasksRes) ? tasksRes : (tasksRes.data || []);

      if (projectsData.length > 0) {
        setProjects(projectsData.map((p: any) => ({
          id: p.id,
          name: p.name,
          description: p.description || '',
          color: p.color,
          createdAt: new Date(p.created_at),
          updatedAt: new Date(p.updated_at)
        })));
        
        if (projectsData.length > 0 && !selectedProjectId) {
          setSelectedProjectId(projectsData[0].id);
        }
      }

      if (milestonesData.length > 0) {
        setMilestones(milestonesData.map((m: any) => ({
          id: m.id,
          title: m.title,
          description: m.description || '',
          projectId: m.project_id,
          deadline: new Date(m.deadline),
          createdAt: new Date(m.created_at),
          order: m.order
        })));
      }

      if (tasksData.length > 0) {
        setTasks(tasksData.map((t: any) => ({
          id: t.id,
          title: t.title,
          description: t.description || '',
          status: t.status as TaskStatus,
          priority: t.priority as TaskPriority,
          assigneeId: t.assignee_id,
          milestoneId: t.milestone_id,
          projectId: t.project_id,
          deadline: new Date(t.deadline),
          createdAt: new Date(t.created_at),
          updatedAt: new Date(t.updated_at),
      estimatedHours: t.estimated_hours,
      actualHours: t.actual_hours,
      order: t.order ?? 0,
      startDate: t.start_date ? new Date(t.start_date) : undefined,
      isRecurring: t.is_recurring,
      recurrencePattern: t.recurrence_pattern,
      recurrenceInterval: t.recurrence_interval,
      recurrenceEndDate: t.recurrence_end_date ? new Date(t.recurrence_end_date) : undefined,
      nextOccurrenceDate: t.next_occurrence_date ? new Date(t.next_occurrence_date) : undefined,
    })));
      }

      if (notificationsData && 'notifications' in notificationsData) {
        setNotifications(notificationsData.notifications.map((n: any) => ({
          id: n.id,
          type: n.type as NotificationType,
          title: n.title,
          message: n.message,
          userId: n.user_id,
          taskId: n.task_id || undefined,
          read: n.read,
          createdAt: new Date(n.created_at)
        })));
      }

      if (Array.isArray(profilesData)) {
        setUsers(profilesData.map((p: any) => ({
          id: p.id,
          name: p.name,
          email: p.email,
          avatar: p.avatar || p.name.substring(0, 2).toUpperCase()
        })));
      }

      // Handle meetings data from API
      // Check if meetingsData is the new batch format or old array format
      let meetingsArray: any[] = [];
      let participantsArray: any[] = [];
      let notesArray: any[] = [];
      let documentsArray: any[] = [];

      if (meetingsData && typeof meetingsData === 'object' && 'meetings' in meetingsData) {
        // New batch format
        meetingsArray = meetingsData.meetings || [];
        participantsArray = meetingsData.participants || [];
        notesArray = meetingsData.notes || [];
        documentsArray = meetingsData.documents || [];
      } else if (Array.isArray(meetingsData)) {
        // Old format - fallback to individual fetching
        meetingsArray = meetingsData;
        const allParticipants: any[] = [];
        const allNotes: any[] = [];
        const allDocuments: any[] = [];

        for (const meeting of meetingsArray) {
          try {
            const [participants, notes, documents] = await Promise.all([
              apiClient.getMeetingParticipants(meeting.id).catch(() => []),
              apiClient.getMeetingNotes(meeting.id).catch(() => []),
              apiClient.getMeetingDocuments(meeting.id).catch(() => [])
            ]);
            
            allParticipants.push(...(Array.isArray(participants) ? participants : []));
            allNotes.push(...(Array.isArray(notes) ? notes : []));
            allDocuments.push(...(Array.isArray(documents) ? documents : []));
          } catch (error) {
            console.error(`Error fetching data for meeting ${meeting.id}:`, error);
          }
        }
        participantsArray = allParticipants;
        notesArray = allNotes;
        documentsArray = allDocuments;
      }

      if (meetingsArray.length > 0) {
        setMeetings(meetingsArray.map((m: any) => ({
          id: m.id,
          title: m.title,
          objective: m.objective || undefined,
          scheduledAt: new Date(m.scheduled_at),
          expectedDurationMinutes: m.expected_duration_minutes,
          status: m.status as MeetingStatus,
          organizerId: m.organizer_id,
          projectId: m.project_id || undefined,
          jitsiRoomName: m.jitsi_room_name,
          jitsiServerUrl: m.jitsi_server_url || undefined,
          startedAt: m.started_at ? new Date(m.started_at) : undefined,
          endedAt: m.ended_at ? new Date(m.ended_at) : undefined,
          whiteboardSnapshotId: m.whiteboard_snapshot_id || undefined,
          createdAt: new Date(m.created_at),
          updatedAt: new Date(m.updated_at)
        })));

        setMeetingParticipants(participantsArray.map((p: any) => ({
          id: p.id,
          meetingId: p.meeting_id,
          userId: p.user_id,
          isRequired: p.is_required,
          createdAt: new Date(p.created_at)
        })));

        setMeetingNotes(notesArray.map((n: any) => ({
          id: n.id,
          meetingId: n.meeting_id,
          userId: n.user_id,
          content: n.content,
          version: n.version,
          createdAt: new Date(n.created_at),
          updatedAt: new Date(n.updated_at)
        })));

        setMeetingDocuments(documentsArray.map((d: any) => ({
          id: d.id,
          meetingId: d.meeting_id,
          userId: d.user_id,
          documentName: d.document_name,
          originalFileName: d.original_file_name,
          filePath: d.file_path,
          fileSize: d.file_size,
          fileType: d.file_type,
          uploadedAt: new Date(d.uploaded_at)
        })));
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    } finally {
      setLoading(false);
    }
  }, [user, selectedProjectId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Subscribe to realtime notifications via Socket.io
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('auth_token');
    if (!token) return;

    const socket = connectSocket(token);

    socket.on('notification', (n: any) => {
      // Only process notifications for current user
      if (n.user_id !== user?.id && n.user_id !== profile?.id) return;

      const newNotification: Notification = {
        id: n.id,
        type: n.type as NotificationType,
        title: n.title,
        message: n.message,
        userId: n.user_id,
        taskId: n.task_id || undefined,
        read: n.read,
        createdAt: new Date(n.created_at)
      };
      setNotifications(prev => [newNotification, ...prev]);
      
      // Play notification sound
      if (shouldPlaySound(true)) {
        playNotificationSound();
      }
      
      toast({
        title: newNotification.title,
        description: newNotification.message,
      });
    });

    return () => {
      const currentSocket = getSocket();
      if (currentSocket) {
        currentSocket.off('notification');
      }
    };
  }, [user, profile, toast]);

  // Subscribe to realtime meeting updates via Socket.io
  useEffect(() => {
    if (!user) return;

    const token = localStorage.getItem('auth_token');
    if (!token) return;

    const socket = connectSocket(token);

    socket.on('meeting:created', (data: { meetingId: string; meeting: any }) => {
      const m = data.meeting;
      const newMeeting: Meeting = {
        id: m.id,
        title: m.title,
        objective: m.objective || undefined,
        scheduledAt: new Date(m.scheduled_at),
        expectedDurationMinutes: m.expected_duration_minutes,
        status: m.status as MeetingStatus,
        organizerId: m.organizer_id,
        projectId: m.project_id || undefined,
        jitsiRoomName: m.jitsi_room_name,
        jitsiServerUrl: m.jitsi_server_url || undefined,
        startedAt: m.started_at ? new Date(m.started_at) : undefined,
        endedAt: m.ended_at ? new Date(m.ended_at) : undefined,
        whiteboardSnapshotId: m.whiteboard_snapshot_id || undefined,
        createdAt: new Date(m.created_at),
        updatedAt: new Date(m.updated_at)
      };
      setMeetings(prev => [newMeeting, ...prev]);
    });

    socket.on('meeting:updated', (data: { meetingId: string; meeting?: any; status?: string }) => {
      if (data.meeting) {
        const m = data.meeting;
        setMeetings(prev => prev.map(meeting => 
          meeting.id === data.meetingId ? {
            ...meeting,
            title: m.title,
            objective: m.objective || undefined,
            scheduledAt: new Date(m.scheduled_at),
            expectedDurationMinutes: m.expected_duration_minutes,
            status: m.status as MeetingStatus,
            projectId: m.project_id || undefined,
            jitsiRoomName: m.jitsi_room_name,
            jitsiServerUrl: m.jitsi_server_url || undefined,
            startedAt: m.started_at ? new Date(m.started_at) : undefined,
            endedAt: m.ended_at ? new Date(m.ended_at) : undefined,
            whiteboardSnapshotId: m.whiteboard_snapshot_id || undefined,
            updatedAt: new Date(m.updated_at)
          } : meeting
        ));
      } else if (data.status) {
        // Partial update with just status
        setMeetings(prev => prev.map(meeting => 
          meeting.id === data.meetingId ? {
            ...meeting,
            status: data.status as MeetingStatus,
            startedAt: data.status === 'active' ? new Date() : meeting.startedAt,
            endedAt: data.status === 'finished' ? new Date() : meeting.endedAt,
            updatedAt: new Date()
          } : meeting
        ));
      }
    });

    socket.on('meeting:deleted', (data: { meetingId: string }) => {
      setMeetings(prev => prev.filter(m => m.id !== data.meetingId));
      setMeetingParticipants(prev => prev.filter(p => p.meetingId !== data.meetingId));
      setMeetingNotes(prev => prev.filter(n => n.meetingId !== data.meetingId));
      setMeetingDocuments(prev => prev.filter(d => d.meetingId !== data.meetingId));
    });

    return () => {
      const currentSocket = getSocket();
      if (currentSocket) {
        currentSocket.off('meeting:created');
        currentSocket.off('meeting:updated');
        currentSocket.off('meeting:deleted');
      }
    };
  }, [user]);

  const addProject = async (projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;

    try {
      const data = await apiClient.createProject({
        name: projectData.name,
        description: projectData.description,
        color: projectData.color,
      });

      const newProject: Project = {
        id: data.id,
        name: data.name,
        description: data.description || '',
        color: data.color,
        createdAt: new Date(data.created_at),
        updatedAt: new Date(data.updated_at)
      };

      setProjects(prev => [newProject, ...prev]);
      setSelectedProjectId(newProject.id);
      await logActivity('created', 'project', newProject.id, newProject.name);
      toast({ title: 'Success', description: 'Project created successfully' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to create project' });
    }
  };

  const deleteProject = async (projectId: string) => {
    try {
      await apiClient.deleteProject(projectId);

      const project = projects.find(p => p.id === projectId);
      setProjects(prev => prev.filter(p => p.id !== projectId));
      if (selectedProjectId === projectId) {
        const remaining = projects.filter(p => p.id !== projectId);
        setSelectedProjectId(remaining.length > 0 ? remaining[0].id : null);
      }
      await logActivity('deleted', 'project', projectId, project?.name);
      toast({ title: 'Success', description: 'Project deleted successfully' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to delete project' });
    }
  };

  const reorderProjects = async (sourceIndex: number, destIndex: number) => {
    const reordered = Array.from(projects);
    const [removed] = reordered.splice(sourceIndex, 1);
    reordered.splice(destIndex, 0, removed);
    
    // Update local state immediately for responsiveness
    setProjects(reordered);
    
    // Update order in database via API
    const updates = reordered.map((project, index) => ({
      id: project.id,
      order: index
    }));
    
    try {
      for (const update of updates) {
        await apiClient.updateProject(update.id, { order: update.order });
      }
    } catch (error: any) {
      logger.error('Failed to update project order', error);
      // Revert local state on error
      setProjects(projects);
    }
  };

  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt' | 'order'>) => {
    if (!user) return;

    try {
      const result = await apiClient.createTask({
        title: taskData.title,
        description: taskData.description,
        status: taskData.status,
        priority: taskData.priority,
        assignee_id: taskData.assigneeId || undefined,
        milestone_id: taskData.milestoneId,
        project_id: taskData.projectId,
        deadline: taskData.deadline.toISOString(),
        estimated_hours: taskData.estimatedHours || undefined,
        actual_hours: taskData.actualHours || undefined,
        start_date: taskData.startDate?.toISOString(),
        is_recurring: taskData.isRecurring || undefined,
        recurrence_pattern: taskData.recurrencePattern,
        recurrence_interval: taskData.recurrenceInterval,
        recurrence_end_date: taskData.recurrenceEndDate?.toISOString(),
      });

      const newTask: Task = {
        id: result.id,
        title: result.title,
        description: result.description || '',
        status: result.status as TaskStatus,
        priority: result.priority as TaskPriority,
        assigneeId: result.assignee_id,
        milestoneId: result.milestone_id,
        projectId: result.project_id,
        deadline: new Date(result.deadline),
        createdAt: new Date(result.created_at),
        updatedAt: new Date(result.updated_at),
        estimatedHours: result.estimated_hours,
        actualHours: result.actual_hours,
        order: result.order ?? 0,
        startDate: result.start_date ? new Date(result.start_date) : undefined,
        isRecurring: result.is_recurring,
        recurrencePattern: result.recurrence_pattern,
        recurrenceInterval: result.recurrence_interval,
        recurrenceEndDate: result.recurrence_end_date ? new Date(result.recurrence_end_date) : undefined,
        nextOccurrenceDate: result.next_occurrence_date ? new Date(result.next_occurrence_date) : undefined,
      };

      setTasks(prev => [newTask, ...prev]);

      // Create notification for assignee
      if (taskData.assigneeId && taskData.assigneeId !== user.id) {
        await addNotification({
          type: 'task-assigned',
          title: 'New task assigned',
          message: `You have been assigned to "${taskData.title}"`,
          userId: taskData.assigneeId,
          taskId: newTask.id,
          read: false,
        });
      }

      await logActivity('created', 'task', newTask.id, newTask.title);
      toast({ title: 'Success', description: 'Task created successfully' });
    } catch (error) {
      console.error('Error creating task:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to create task' });
    }
  };

  const updateTask = async (taskId: string, updates: Partial<Task>) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const dbUpdates: any = {};
    if (updates.title !== undefined) dbUpdates.title = updates.title;
    if (updates.description !== undefined) dbUpdates.description = updates.description;
    if (updates.status !== undefined) dbUpdates.status = updates.status;
    if (updates.priority !== undefined) dbUpdates.priority = updates.priority;
    if (updates.assigneeId !== undefined) dbUpdates.assignee_id = updates.assigneeId;
    if (updates.deadline !== undefined) dbUpdates.deadline = updates.deadline.toISOString();

    const { error } = await supabase
      .from('tasks')
      .update(dbUpdates)
      .eq('id', taskId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to update task' });
      return;
    }

    setTasks(prev =>
      prev.map(t => t.id === taskId ? { ...t, ...updates, updatedAt: new Date() } : t)
    );

    // Create notification for status updates
    if (updates.status && updates.status !== task.status && task.assigneeId && user) {
      await addNotification({
        type: 'status-update',
        title: 'Task status updated',
        message: `"${task.title}" was marked as ${updates.status}`,
        userId: task.assigneeId,
        taskId: task.id,
        read: false,
      });
    }

    // Log activity for status changes
    if (updates.status && updates.status !== task.status) {
      const action = updates.status === 'done' ? 'completed' : 'updated';
      await logActivity(action, 'task', taskId, task.title, { status: updates.status });
    }
  };

  const deleteTask = async (taskId: string) => {
    const { error } = await supabase
      .from('tasks')
      .delete()
      .eq('id', taskId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete task' });
      return;
    }

    const task = tasks.find(t => t.id === taskId);
    setTasks(prev => prev.filter(t => t.id !== taskId));
    await logActivity('deleted', 'task', taskId, task?.title);
    toast({ title: 'Success', description: 'Task deleted successfully' });
  };

  const reorderTasks = async (taskId: string, newStatus: TaskStatus, sourceIndex: number, destIndex: number, tasksInDestColumn: Task[]) => {
    // Find the task being moved
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    // Create new ordered list for destination column
    const reorderedColumn = tasksInDestColumn.filter(t => t.id !== taskId);
    reorderedColumn.splice(destIndex, 0, { ...task, status: newStatus });

    // Update order values
    const updates = reorderedColumn.map((t, index) => ({
      id: t.id,
      order: index,
      status: t.id === taskId ? newStatus : t.status
    }));

    // Update local state immediately
    setTasks(prev => {
      const otherTasks = prev.filter(t => t.status !== newStatus || t.id === taskId);
      const updatedTasks = prev.map(t => {
        const update = updates.find(u => u.id === t.id);
        if (update) {
          return { ...t, order: update.order, status: update.status as TaskStatus };
        }
        return t;
      });
      return updatedTasks;
    });

    // Persist to database via API
    try {
      for (const update of updates) {
        await apiClient.updateTask(update.id, { 
          order: update.order, 
          status: update.status 
        });
      }
    } catch (error: any) {
      logger.error('Failed to update task order/status', error);
      // Optionally revert local state on error
    }
  };

  const addMilestone = async (milestoneData: Omit<Milestone, 'id' | 'createdAt'>) => {
    if (!user) return;

    try {
      const data = await apiClient.createMilestone({
        title: milestoneData.title,
        description: milestoneData.description,
        project_id: milestoneData.projectId,
        deadline: milestoneData.deadline.toISOString(),
        order: milestoneData.order,
      });

      const newMilestone: Milestone = {
        id: data.id,
        title: data.title,
        description: data.description || '',
        projectId: data.project_id,
        deadline: new Date(data.deadline),
        createdAt: new Date(data.created_at),
        order: data.order
      };

      setMilestones(prev => [...prev, newMilestone]);
      await logActivity('created', 'milestone', newMilestone.id, newMilestone.title);
      toast({ title: 'Success', description: 'Milestone created successfully' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to create milestone' });
    }
  };

  const deleteMilestone = async (milestoneId: string) => {
    try {
      await apiClient.deleteMilestone(milestoneId);

      const milestone = milestones.find(m => m.id === milestoneId);
      setMilestones(prev => prev.filter(m => m.id !== milestoneId));
      await logActivity('deleted', 'milestone', milestoneId, milestone?.title);
      toast({ title: 'Success', description: 'Milestone deleted successfully' });
    } catch (error: any) {
      toast({ variant: 'destructive', title: 'Error', description: error.message || 'Failed to delete milestone' });
    }
  };

  const addNotification = async (notificationData: Omit<Notification, 'id' | 'createdAt'>) => {
    try {
      await apiClient.createNotification({
        type: notificationData.type,
        title: notificationData.title,
        message: notificationData.message,
        user_id: notificationData.userId,
        task_id: notificationData.taskId
      });
      // Notification will be added via Socket.io event
    } catch (error) {
      console.error('Failed to create notification:', error);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      await apiClient.markNotificationRead(notificationId);
      setNotifications(prev =>
        prev.map(n => (n.id === notificationId ? { ...n, read: true } : n))
      );
    } catch (error) {
      console.error('Failed to mark notification as read:', error);
    }
  };

  const markAllNotificationsRead = async () => {
    try {
      await apiClient.markAllNotificationsRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error);
    }
  };

  const deleteNotification = async (notificationId: string) => {
    try {
      await apiClient.deleteNotification(notificationId);
      setNotifications(prev => prev.filter(n => n.id !== notificationId));
    } catch (error) {
      console.error('Failed to delete notification:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete notification' });
    }
  };

  const deleteAllReadNotifications = async () => {
    try {
      await apiClient.deleteAllReadNotifications();
      setNotifications(prev => prev.filter(n => !n.read));
      toast({ title: 'Success', description: 'All read notifications deleted' });
    } catch (error) {
      console.error('Failed to delete all read notifications:', error);
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete notifications' });
    }
  };

  const unreadNotificationCount = notifications.filter(n => !n.read && n.userId === user?.id).length;

  // Filtered data based on search query
  const filteredTasks = tasks.filter(task => 
    searchQuery === '' || 
    task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    task.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredMilestones = milestones.filter(milestone =>
    searchQuery === '' ||
    milestone.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    milestone.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Meeting functions
  const generateJitsiRoomName = (title: string): string => {
    const slug = title.toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .substring(0, 50);
    const random = Math.random().toString(36).substring(2, 9);
    return `${slug}-${random}`;
  };

  const createMeeting = async (
    meetingData: Omit<Meeting, 'id' | 'createdAt' | 'updatedAt' | 'status' | 'jitsiRoomName'>,
    participantIds: string[]
  ): Promise<Meeting> => {
    if (!user || !profile) throw new Error('User not authenticated');

    // Ensure we have a backend token
    const existingToken = localStorage.getItem('auth_token');
    if (!existingToken) {
      try {
        await apiClient.syncSupabaseUser(user.id, user.email || profile.email, profile.name);
      } catch (error) {
        console.error('Failed to sync Supabase user to backend:', error);
        throw new Error('Failed to authenticate with backend');
      }
    }

    try {
      const result: any = await apiClient.createMeeting({
        title: meetingData.title,
        objective: meetingData.objective,
        scheduled_at: meetingData.scheduledAt.toISOString(),
        expected_duration_minutes: meetingData.expectedDurationMinutes,
        project_id: meetingData.projectId || undefined, // Only send if defined
        jitsi_server_url: meetingData.jitsiServerUrl,
        participant_ids: participantIds
      });

      const newMeeting: Meeting = {
        id: result.id,
        title: result.title,
        objective: result.objective || undefined,
        scheduledAt: new Date(result.scheduled_at),
        expectedDurationMinutes: result.expected_duration_minutes,
        status: result.status as MeetingStatus,
        organizerId: result.organizer_id,
        projectId: result.project_id || undefined,
        jitsiRoomName: result.jitsi_room_name,
        jitsiServerUrl: result.jitsi_server_url || undefined,
        createdAt: new Date(result.created_at),
        updatedAt: new Date(result.updated_at)
      };

      setMeetings(prev => [newMeeting, ...prev]);
      await fetchData(); // Refresh to get participants
      await logActivity('created', 'meeting', newMeeting.id, newMeeting.title);
      toast({ title: 'Success', description: 'Meeting created successfully' });
      return newMeeting;
    } catch (error: any) {
      console.error('Failed to create meeting:', error);
      console.error('Error details:', error.errorData || error);
      const errorMessage = error.errorData?.details || error.errorData?.error || error.message || 'Failed to create meeting';
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: errorMessage
      });
      throw error;
    }
  };

  const updateMeeting = async (meetingId: string, updates: Partial<Meeting>) => {
    try {
      const dbUpdates: any = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title;
      if (updates.objective !== undefined) dbUpdates.objective = updates.objective;
      if (updates.scheduledAt !== undefined) dbUpdates.scheduled_at = updates.scheduledAt.toISOString();
      if (updates.expectedDurationMinutes !== undefined) dbUpdates.expected_duration_minutes = updates.expectedDurationMinutes;
      if (updates.status !== undefined) dbUpdates.status = updates.status;
      if (updates.projectId !== undefined) dbUpdates.project_id = updates.projectId || null;
      if (updates.whiteboardSnapshotId !== undefined) dbUpdates.whiteboard_snapshot_id = updates.whiteboardSnapshotId || null;
      if (updates.startedAt !== undefined) dbUpdates.started_at = updates.startedAt ? updates.startedAt.toISOString() : null;
      if (updates.endedAt !== undefined) dbUpdates.ended_at = updates.endedAt ? updates.endedAt.toISOString() : null;

      await apiClient.updateMeeting(meetingId, dbUpdates);

      setMeetings(prev =>
        prev.map(m => m.id === meetingId ? { ...m, ...updates, updatedAt: new Date() } : m)
      );
      await logActivity('updated', 'meeting', meetingId);
    } catch (error: any) {
      console.error('Failed to update meeting:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to update meeting' 
      });
    }
  };

  const startMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    try {
      await apiClient.startMeeting(meetingId);
      await updateMeeting(meetingId, {
        status: 'active',
        startedAt: new Date()
      });
      await logActivity('started', 'meeting', meetingId, meeting.title);
      toast({ title: 'Meeting started', description: 'The meeting is now active' });
    } catch (error: any) {
      console.error('Failed to start meeting:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to start meeting' 
      });
    }
  };

  const finishMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    try {
      await apiClient.finishMeeting(meetingId);
      await updateMeeting(meetingId, {
        status: 'finished',
        endedAt: new Date()
      });
      await logActivity('finished', 'meeting', meetingId, meeting.title);
      toast({ title: 'Meeting finished', description: 'The meeting has been completed' });
    } catch (error: any) {
      console.error('Failed to finish meeting:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to finish meeting' 
      });
    }
  };

  const deleteMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    
    try {
      await apiClient.deleteMeeting(meetingId);
      setMeetings(prev => prev.filter(m => m.id !== meetingId));
      await logActivity('deleted', 'meeting', meetingId, meeting?.title);
      toast({ title: 'Success', description: 'Meeting deleted successfully' });
    } catch (error: any) {
      console.error('Failed to delete meeting:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to delete meeting' 
      });
    }
  };

  const addMeetingNote = async (meetingId: string, content: string) => {
    if (!user) return;

    try {
      const result: any = await apiClient.createMeetingNote(meetingId, content);
      const newNote: MeetingNote = {
        id: result.id,
        meetingId: result.meeting_id,
        userId: result.user_id,
        content: result.content,
        version: result.version,
        createdAt: new Date(result.created_at),
        updatedAt: new Date(result.updated_at)
      };

      setMeetingNotes(prev => [newNote, ...prev]);
    } catch (error: any) {
      console.error('Failed to add note:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to add note' 
      });
    }
  };

  const updateMeetingNote = async (noteId: string, content: string) => {
    try {
      await apiClient.updateMeetingNote(noteId, content);
      setMeetingNotes(prev =>
        prev.map(n => n.id === noteId ? { ...n, content, updatedAt: new Date() } : n)
      );
    } catch (error: any) {
      console.error('Failed to update note:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to update note' 
      });
    }
  };

  const uploadMeetingDocument = async (meetingId: string, file: File, documentName: string) => {
    if (!user) return;

    try {
      const result: any = await apiClient.uploadMeetingDocument(meetingId, file, documentName);
      const newDoc: MeetingDocument = {
        id: result.id,
        meetingId: result.meeting_id,
        userId: result.user_id,
        documentName: result.document_name,
        originalFileName: result.original_file_name,
        filePath: result.file_path,
        fileSize: result.file_size,
        fileType: result.file_type,
        uploadedAt: new Date(result.uploaded_at)
      };

      setMeetingDocuments(prev => [newDoc, ...prev]);
      toast({ title: 'Success', description: 'Document uploaded successfully' });
    } catch (error: any) {
      console.error('Failed to upload document:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to upload document' 
      });
    }
  };

  const deleteMeetingDocument = async (documentId: string) => {
    const doc = meetingDocuments.find(d => d.id === documentId);
    if (!doc) return;

    try {
      await apiClient.deleteMeetingDocument(documentId);
      setMeetingDocuments(prev => prev.filter(d => d.id !== documentId));
      toast({ title: 'Success', description: 'Document deleted successfully' });
    } catch (error: any) {
      console.error('Failed to delete document:', error);
      toast({ 
        variant: 'destructive', 
        title: 'Error', 
        description: error.message || 'Failed to delete document' 
      });
    }
  };

  const getMeetingById = (meetingId: string): Meeting | undefined => {
    return meetings.find(m => m.id === meetingId);
  };

  return (
    <AppContext.Provider
      value={{
        projects,
        milestones,
        tasks,
        notifications,
        users,
        currentUser,
        selectedProjectId,
        searchQuery,
        loading,
        meetings,
        meetingParticipants,
        meetingNotes,
        meetingDocuments,
        setSelectedProjectId,
        setSearchQuery,
        addProject,
        deleteProject,
        reorderProjects,
        addTask,
        updateTask,
        deleteTask,
        reorderTasks,
        addMilestone,
        deleteMilestone,
        addNotification,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        deleteAllReadNotifications,
        unreadNotificationCount,
        filteredTasks,
        filteredMilestones,
        refreshData: fetchData,
        createMeeting,
        updateMeeting,
        startMeeting,
        finishMeeting,
        deleteMeeting,
        addMeetingNote,
        updateMeetingNote,
        uploadMeetingDocument,
        deleteMeetingDocument,
        getMeetingById,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
