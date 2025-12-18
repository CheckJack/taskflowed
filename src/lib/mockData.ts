import { User, Project, Milestone, Task, Notification } from './types';

// Mock Users
export const mockUsers: User[] = [
  { id: '1', name: 'Sarah Chen', email: 'sarah@company.com', avatar: 'SC' },
  { id: '2', name: 'Marcus Johnson', email: 'marcus@company.com', avatar: 'MJ' },
  { id: '3', name: 'Elena Rodriguez', email: 'elena@company.com', avatar: 'ER' },
  { id: '4', name: 'Alex Kim', email: 'alex@company.com', avatar: 'AK' },
];

// Mock Tasks
export const mockTasks: Task[] = [
  {
    id: 't1',
    title: 'Design system setup',
    description: 'Create color tokens, typography, and component library',
    status: 'done',
    priority: 'high',
    assigneeId: '1',
    milestoneId: 'm1',
    projectId: 'p1',
    deadline: new Date('2024-12-10'),
    createdAt: new Date('2024-12-01'),
    updatedAt: new Date('2024-12-08'),
  },
  {
    id: 't2',
    title: 'User authentication flow',
    description: 'Implement login, signup, and password reset',
    status: 'in-progress',
    priority: 'high',
    assigneeId: '2',
    milestoneId: 'm1',
    projectId: 'p1',
    deadline: new Date('2025-01-05'),
    createdAt: new Date('2024-12-05'),
    updatedAt: new Date('2024-12-15'),
  },
  {
    id: 't3',
    title: 'Dashboard layout',
    description: 'Create responsive dashboard with sidebar navigation',
    status: 'todo',
    priority: 'medium',
    assigneeId: '3',
    milestoneId: 'm1',
    projectId: 'p1',
    deadline: new Date('2025-01-10'),
    createdAt: new Date('2024-12-10'),
    updatedAt: new Date('2024-12-10'),
  },
  {
    id: 't4',
    title: 'API integration',
    description: 'Connect frontend to backend services',
    status: 'todo',
    priority: 'high',
    assigneeId: '4',
    milestoneId: 'm2',
    projectId: 'p1',
    deadline: new Date('2025-01-15'),
    createdAt: new Date('2024-12-08'),
    updatedAt: new Date('2024-12-08'),
  },
  {
    id: 't5',
    title: 'Unit testing',
    description: 'Write tests for core components',
    status: 'todo',
    priority: 'medium',
    assigneeId: '1',
    milestoneId: 'm2',
    projectId: 'p1',
    deadline: new Date('2025-01-20'),
    createdAt: new Date('2024-12-12'),
    updatedAt: new Date('2024-12-12'),
  },
];

// Mock Milestones
export const mockMilestones: Milestone[] = [
  {
    id: 'm1',
    title: 'Phase 1: Foundation',
    description: 'Core infrastructure and design system',
    projectId: 'p1',
    deadline: new Date('2024-12-31'),
    createdAt: new Date('2024-12-01'),
    order: 1,
  },
  {
    id: 'm2',
    title: 'Phase 2: Integration',
    description: 'API connections and data flow',
    projectId: 'p1',
    deadline: new Date('2025-01-15'),
    createdAt: new Date('2024-12-01'),
    order: 2,
  },
  {
    id: 'm3',
    title: 'Phase 3: Launch',
    description: 'Testing, optimization, and deployment',
    projectId: 'p1',
    deadline: new Date('2025-01-31'),
    createdAt: new Date('2024-12-01'),
    order: 3,
  },
];

// Mock Projects
export const mockProjects: Project[] = [
  {
    id: 'p1',
    name: 'TaskFlow Platform',
    description: 'Collaborative project management tool',
    color: 'hsl(168 84% 50%)',
    createdAt: new Date('2024-12-01'),
    updatedAt: new Date('2024-12-15'),
  },
  {
    id: 'p2',
    name: 'Mobile App Redesign',
    description: 'Complete overhaul of the mobile experience',
    color: 'hsl(280 84% 60%)',
    createdAt: new Date('2024-11-15'),
    updatedAt: new Date('2024-12-10'),
  },
];

// Mock Notifications
export const mockNotifications: Notification[] = [
  {
    id: 'n1',
    type: 'task-assigned',
    title: 'New task assigned',
    message: 'You have been assigned to "Dashboard layout"',
    userId: '3',
    taskId: 't3',
    read: false,
    createdAt: new Date('2024-12-18T10:30:00'),
  },
  {
    id: 'n2',
    type: 'deadline-approaching',
    title: 'Deadline approaching',
    message: '"API integration" is due in 2 days',
    userId: '4',
    taskId: 't4',
    read: false,
    createdAt: new Date('2024-12-18T09:00:00'),
  },
  {
    id: 'n3',
    type: 'status-update',
    title: 'Task status updated',
    message: 'Sarah marked "Design system setup" as done',
    userId: '2',
    taskId: 't1',
    read: true,
    createdAt: new Date('2024-12-17T16:45:00'),
  },
  {
    id: 'n4',
    type: 'deadline-passed',
    title: 'Deadline missed',
    message: '"API integration" deadline has passed',
    userId: '4',
    taskId: 't4',
    read: false,
    createdAt: new Date('2024-12-16T00:00:00'),
  },
];

// Current user (for demo purposes)
export const currentUser = mockUsers[0];
