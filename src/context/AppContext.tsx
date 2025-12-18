import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Project, Milestone, Task, Notification, User } from '@/lib/types';
import { mockProjects, mockMilestones, mockTasks, mockNotifications, mockUsers, currentUser } from '@/lib/mockData';

interface AppContextType {
  projects: Project[];
  milestones: Milestone[];
  tasks: Task[];
  notifications: Notification[];
  users: User[];
  currentUser: User;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => void;
  addTask: (task: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateTask: (taskId: string, updates: Partial<Task>) => void;
  deleteTask: (taskId: string) => void;
  addMilestone: (milestone: Omit<Milestone, 'id' | 'createdAt'>) => void;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt'>) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  unreadNotificationCount: number;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [projects, setProjects] = useState<Project[]>(mockProjects);
  const [milestones, setMilestones] = useState<Milestone[]>(mockMilestones);
  const [tasks, setTasks] = useState<Task[]>(mockTasks);
  const [notifications, setNotifications] = useState<Notification[]>(mockNotifications);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>('p1');

  const addProject = (projectData: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newProject: Project = {
      ...projectData,
      id: `p${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setProjects(prev => [...prev, newProject]);
    setSelectedProjectId(newProject.id);
  };

  const addTask = (taskData: Omit<Task, 'id' | 'createdAt' | 'updatedAt'>) => {
    const newTask: Task = {
      ...taskData,
      id: `t${Date.now()}`,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    setTasks(prev => [...prev, newTask]);

    // Create notification for assignee
    if (taskData.assigneeId && taskData.assigneeId !== currentUser.id) {
      const assignee = mockUsers.find(u => u.id === taskData.assigneeId);
      if (assignee) {
        addNotification({
          type: 'task-assigned',
          title: 'New task assigned',
          message: `You have been assigned to "${taskData.title}"`,
          userId: taskData.assigneeId,
          taskId: newTask.id,
          read: false,
        });
      }
    }
  };

  const updateTask = (taskId: string, updates: Partial<Task>) => {
    setTasks(prev =>
      prev.map(task => {
        if (task.id === taskId) {
          const updatedTask = { ...task, ...updates, updatedAt: new Date() };
          
          // Create notification for status updates
          if (updates.status && updates.status !== task.status && task.assigneeId) {
            addNotification({
              type: 'status-update',
              title: 'Task status updated',
              message: `"${task.title}" was marked as ${updates.status}`,
              userId: task.assigneeId,
              taskId: task.id,
              read: false,
            });
          }
          
          return updatedTask;
        }
        return task;
      })
    );
  };

  const deleteTask = (taskId: string) => {
    setTasks(prev => prev.filter(task => task.id !== taskId));
  };

  const addMilestone = (milestoneData: Omit<Milestone, 'id' | 'createdAt'>) => {
    const newMilestone: Milestone = {
      ...milestoneData,
      id: `m${Date.now()}`,
      createdAt: new Date(),
    };
    setMilestones(prev => [...prev, newMilestone]);
  };

  const addNotification = (notificationData: Omit<Notification, 'id' | 'createdAt'>) => {
    const newNotification: Notification = {
      ...notificationData,
      id: `n${Date.now()}`,
      createdAt: new Date(),
    };
    setNotifications(prev => [newNotification, ...prev]);
  };

  const markNotificationRead = (notificationId: string) => {
    setNotifications(prev =>
      prev.map(n => (n.id === notificationId ? { ...n, read: true } : n))
    );
  };

  const markAllNotificationsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const unreadNotificationCount = notifications.filter(n => !n.read && n.userId === currentUser.id).length;

  return (
    <AppContext.Provider
      value={{
        projects,
        milestones,
        tasks,
        notifications,
        users: mockUsers,
        currentUser,
        selectedProjectId,
        setSelectedProjectId,
        addProject,
        addTask,
        updateTask,
        deleteTask,
        addMilestone,
        addNotification,
        markNotificationRead,
        markAllNotificationsRead,
        unreadNotificationCount,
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
