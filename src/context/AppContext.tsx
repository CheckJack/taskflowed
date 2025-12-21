import React, { createContext, useContext, useState, ReactNode, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';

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
      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action,
        entity_type: entityType,
        entity_id: entityId || null,
        entity_name: entityName || null,
        details: details || null
      });
    } catch (error) {
      console.error('Failed to log activity:', error);
    }
  }, [user]);

  const currentUser: User | null = profile ? {
    id: profile.id,
    name: profile.name,
    email: profile.email,
    avatar: profile.avatar || profile.name.substring(0, 2).toUpperCase()
  } : null;

  const fetchData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }

    try {
      // Fetch all data in parallel
      const [projectsRes, milestonesRes, tasksRes, notificationsRes, profilesRes, meetingsRes, participantsRes, notesRes, documentsRes] = await Promise.all([
        supabase.from('projects').select('*').order('order', { ascending: true }),
        supabase.from('milestones').select('*').order('order', { ascending: true }),
        supabase.from('tasks').select('*').order('order', { ascending: true }),
        supabase.from('notifications').select('*').order('created_at', { ascending: false }),
        supabase.from('profiles').select('*'),
        supabase.from('meetings').select('*').order('scheduled_at', { ascending: false }),
        supabase.from('meeting_participants').select('*'),
        supabase.from('meeting_notes').select('*').order('created_at', { ascending: false }),
        supabase.from('meeting_documents').select('*').order('uploaded_at', { ascending: false })
      ]);

      if (projectsRes.data) {
        setProjects(projectsRes.data.map(p => ({
          id: p.id,
          name: p.name,
          description: p.description || '',
          color: p.color,
          createdAt: new Date(p.created_at),
          updatedAt: new Date(p.updated_at)
        })));
        
        if (projectsRes.data.length > 0 && !selectedProjectId) {
          setSelectedProjectId(projectsRes.data[0].id);
        }
      }

      if (milestonesRes.data) {
        setMilestones(milestonesRes.data.map(m => ({
          id: m.id,
          title: m.title,
          description: m.description || '',
          projectId: m.project_id,
          deadline: new Date(m.deadline),
          createdAt: new Date(m.created_at),
          order: m.order
        })));
      }

      if (tasksRes.data) {
        setTasks(tasksRes.data.map(t => ({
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
          order: t.order ?? 0
        })));
      }

      if (notificationsRes.data) {
        setNotifications(notificationsRes.data.map(n => ({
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

      if (profilesRes.data) {
        setUsers(profilesRes.data.map(p => ({
          id: p.id,
          name: p.name,
          email: p.email,
          avatar: p.avatar || p.name.substring(0, 2).toUpperCase()
        })));
      }

      if (meetingsRes.data) {
        setMeetings(meetingsRes.data.map(m => ({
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
      }

      if (participantsRes.data) {
        setMeetingParticipants(participantsRes.data.map(p => ({
          id: p.id,
          meetingId: p.meeting_id,
          userId: p.user_id,
          isRequired: p.is_required,
          createdAt: new Date(p.created_at)
        })));
      }

      if (notesRes.data) {
        setMeetingNotes(notesRes.data.map(n => ({
          id: n.id,
          meetingId: n.meeting_id,
          userId: n.user_id,
          content: n.content,
          version: n.version,
          createdAt: new Date(n.created_at),
          updatedAt: new Date(n.updated_at)
        })));
      }

      if (documentsRes.data) {
        setMeetingDocuments(documentsRes.data.map(d => ({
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

  // Subscribe to realtime notifications
  useEffect(() => {
    if (!user) return;

    const channel = supabase
      .channel('notifications-changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${user.id}`
        },
        (payload) => {
          const n = payload.new as any;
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
          
          toast({
            title: newNotification.title,
            description: newNotification.message,
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user, toast]);

  const addProject = async (projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;

    const { data, error } = await supabase
      .from('projects')
      .insert({
        name: projectData.name,
        description: projectData.description,
        color: projectData.color,
        user_id: user.id
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to create project' });
      return;
    }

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
  };

  const deleteProject = async (projectId: string) => {
    const { error } = await supabase
      .from('projects')
      .delete()
      .eq('id', projectId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete project' });
      return;
    }

    const project = projects.find(p => p.id === projectId);
    setProjects(prev => prev.filter(p => p.id !== projectId));
    if (selectedProjectId === projectId) {
      const remaining = projects.filter(p => p.id !== projectId);
      setSelectedProjectId(remaining.length > 0 ? remaining[0].id : null);
    }
    await logActivity('deleted', 'project', projectId, project?.name);
    toast({ title: 'Success', description: 'Project deleted successfully' });
  };

  const reorderProjects = async (sourceIndex: number, destIndex: number) => {
    const reordered = Array.from(projects);
    const [removed] = reordered.splice(sourceIndex, 1);
    reordered.splice(destIndex, 0, removed);
    
    // Update local state immediately for responsiveness
    setProjects(reordered);
    
    // Update order in database
    const updates = reordered.map((project, index) => ({
      id: project.id,
      order: index
    }));
    
    for (const update of updates) {
      await supabase
        .from('projects')
        .update({ order: update.order })
        .eq('id', update.id);
    }
  };

  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    if (!user) return;

    const { data, error } = await supabase
      .from('tasks')
      .insert({
        title: taskData.title,
        description: taskData.description,
        status: taskData.status,
        priority: taskData.priority,
        assignee_id: taskData.assigneeId,
        milestone_id: taskData.milestoneId,
        project_id: taskData.projectId,
        deadline: taskData.deadline.toISOString(),
        user_id: user.id,
        estimated_hours: taskData.estimatedHours,
        actual_hours: taskData.actualHours
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to create task' });
      return;
    }

    const newTask: Task = {
      id: data.id,
      title: data.title,
      description: data.description || '',
      status: data.status as TaskStatus,
      priority: data.priority as TaskPriority,
      assigneeId: data.assignee_id,
      milestoneId: data.milestone_id,
      projectId: data.project_id,
      deadline: new Date(data.deadline),
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at),
      estimatedHours: data.estimated_hours,
      actualHours: data.actual_hours,
      order: data.order ?? 0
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

    // Persist to database
    for (const update of updates) {
      await supabase
        .from('tasks')
        .update({ order: update.order, status: update.status })
        .eq('id', update.id);
    }
  };

  const addMilestone = async (milestoneData: Omit<Milestone, 'id' | 'createdAt'>) => {
    if (!user) return;

    const { data, error } = await supabase
      .from('milestones')
      .insert({
        title: milestoneData.title,
        description: milestoneData.description,
        project_id: milestoneData.projectId,
        deadline: milestoneData.deadline.toISOString(),
        order: milestoneData.order,
        user_id: user.id
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to create milestone' });
      return;
    }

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
  };

  const deleteMilestone = async (milestoneId: string) => {
    const { error } = await supabase
      .from('milestones')
      .delete()
      .eq('id', milestoneId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete milestone' });
      return;
    }

    const milestone = milestones.find(m => m.id === milestoneId);
    setMilestones(prev => prev.filter(m => m.id !== milestoneId));
    await logActivity('deleted', 'milestone', milestoneId, milestone?.title);
    toast({ title: 'Success', description: 'Milestone deleted successfully' });
  };

  const addNotification = async (notificationData: Omit<Notification, 'id' | 'createdAt'>) => {
    const { error } = await supabase
      .from('notifications')
      .insert({
        type: notificationData.type,
        title: notificationData.title,
        message: notificationData.message,
        user_id: notificationData.userId,
        task_id: notificationData.taskId,
        read: notificationData.read
      });

    if (error) {
      console.error('Failed to create notification:', error);
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('id', notificationId);

    if (!error) {
      setNotifications(prev =>
        prev.map(n => (n.id === notificationId ? { ...n, read: true } : n))
      );
    }
  };

  const markAllNotificationsRead = async () => {
    if (!user) return;

    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id)
      .eq('read', false);

    if (!error) {
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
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
    if (!user) throw new Error('User not authenticated');

    const jitsiRoomName = generateJitsiRoomName(meetingData.title);

    const { data: meetingData_res, error: meetingError } = await supabase
      .from('meetings')
      .insert({
        title: meetingData.title,
        objective: meetingData.objective || null,
        scheduled_at: meetingData.scheduledAt.toISOString(),
        expected_duration_minutes: meetingData.expectedDurationMinutes,
        status: 'scheduled',
        organizer_id: user.id,
        project_id: meetingData.projectId || null,
        jitsi_room_name: jitsiRoomName,
        jitsi_server_url: meetingData.jitsiServerUrl || null
      })
      .select()
      .single();

    if (meetingError) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to create meeting' });
      throw meetingError;
    }

    // Add participants
    if (participantIds.length > 0) {
      const participants = participantIds.map(userId => ({
        meeting_id: meetingData_res.id,
        user_id: userId,
        is_required: false
      }));

      await supabase.from('meeting_participants').insert(participants);
    }

    const newMeeting: Meeting = {
      id: meetingData_res.id,
      title: meetingData_res.title,
      objective: meetingData_res.objective || undefined,
      scheduledAt: new Date(meetingData_res.scheduled_at),
      expectedDurationMinutes: meetingData_res.expected_duration_minutes,
      status: meetingData_res.status as MeetingStatus,
      organizerId: meetingData_res.organizer_id,
      projectId: meetingData_res.project_id || undefined,
      jitsiRoomName: meetingData_res.jitsi_room_name,
      jitsiServerUrl: meetingData_res.jitsi_server_url || undefined,
      createdAt: new Date(meetingData_res.created_at),
      updatedAt: new Date(meetingData_res.updated_at)
    };

    setMeetings(prev => [newMeeting, ...prev]);
    await fetchData(); // Refresh to get participants
    await logActivity('created', 'meeting', newMeeting.id, newMeeting.title);
    toast({ title: 'Success', description: 'Meeting created successfully' });
    return newMeeting;
  };

  const updateMeeting = async (meetingId: string, updates: Partial<Meeting>) => {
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

    const { error } = await supabase
      .from('meetings')
      .update(dbUpdates)
      .eq('id', meetingId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to update meeting' });
      return;
    }

    setMeetings(prev =>
      prev.map(m => m.id === meetingId ? { ...m, ...updates, updatedAt: new Date() } : m)
    );
    await logActivity('updated', 'meeting', meetingId);
  };

  const startMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    await updateMeeting(meetingId, {
      status: 'active',
      startedAt: new Date()
    });
    await logActivity('started', 'meeting', meetingId, meeting.title);
    toast({ title: 'Meeting started', description: 'The meeting is now active' });
  };

  const finishMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    if (!meeting) return;

    await updateMeeting(meetingId, {
      status: 'finished',
      endedAt: new Date()
    });
    await logActivity('finished', 'meeting', meetingId, meeting.title);
    toast({ title: 'Meeting finished', description: 'The meeting has been completed' });
  };

  const deleteMeeting = async (meetingId: string) => {
    const meeting = meetings.find(m => m.id === meetingId);
    const { error } = await supabase
      .from('meetings')
      .delete()
      .eq('id', meetingId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete meeting' });
      return;
    }

    setMeetings(prev => prev.filter(m => m.id !== meetingId));
    await logActivity('deleted', 'meeting', meetingId, meeting?.title);
    toast({ title: 'Success', description: 'Meeting deleted successfully' });
  };

  const addMeetingNote = async (meetingId: string, content: string) => {
    if (!user) return;

    const { data, error } = await supabase
      .from('meeting_notes')
      .insert({
        meeting_id: meetingId,
        user_id: user.id,
        content
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to add note' });
      return;
    }

    const newNote: MeetingNote = {
      id: data.id,
      meetingId: data.meeting_id,
      userId: data.user_id,
      content: data.content,
      version: data.version,
      createdAt: new Date(data.created_at),
      updatedAt: new Date(data.updated_at)
    };

    setMeetingNotes(prev => [newNote, ...prev]);
  };

  const updateMeetingNote = async (noteId: string, content: string) => {
    const { error } = await supabase
      .from('meeting_notes')
      .update({ content })
      .eq('id', noteId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to update note' });
      return;
    }

    setMeetingNotes(prev =>
      prev.map(n => n.id === noteId ? { ...n, content, updatedAt: new Date() } : n)
    );
  };

  const uploadMeetingDocument = async (meetingId: string, file: File, documentName: string) => {
    if (!user) return;

    const fileExt = file.name.split('.').pop();
    const fileName = `${meetingId}/${Date.now()}.${fileExt}`;
    const filePath = `meeting-documents/${fileName}`;

    // Upload file to Supabase storage (assuming you have a storage bucket)
    // For now, we'll store the file path and handle upload separately
    const { data: uploadData, error: uploadError } = await supabase.storage
      .from('meeting-documents')
      .upload(filePath, file);

    if (uploadError) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to upload document' });
      return;
    }

    const { data: { publicUrl } } = supabase.storage
      .from('meeting-documents')
      .getPublicUrl(filePath);

    const { data, error } = await supabase
      .from('meeting_documents')
      .insert({
        meeting_id: meetingId,
        user_id: user.id,
        document_name: documentName,
        original_file_name: file.name,
        file_path: publicUrl,
        file_size: file.size,
        file_type: file.type
      })
      .select()
      .single();

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to save document record' });
      return;
    }

    const newDoc: MeetingDocument = {
      id: data.id,
      meetingId: data.meeting_id,
      userId: data.user_id,
      documentName: data.document_name,
      originalFileName: data.original_file_name,
      filePath: data.file_path,
      fileSize: data.file_size,
      fileType: data.file_type,
      uploadedAt: new Date(data.uploaded_at)
    };

    setMeetingDocuments(prev => [newDoc, ...prev]);
    toast({ title: 'Success', description: 'Document uploaded successfully' });
  };

  const deleteMeetingDocument = async (documentId: string) => {
    const doc = meetingDocuments.find(d => d.id === documentId);
    if (!doc) return;

    const { error } = await supabase
      .from('meeting_documents')
      .delete()
      .eq('id', documentId);

    if (error) {
      toast({ variant: 'destructive', title: 'Error', description: 'Failed to delete document' });
      return;
    }

    setMeetingDocuments(prev => prev.filter(d => d.id !== documentId));
    toast({ title: 'Success', description: 'Document deleted successfully' });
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
