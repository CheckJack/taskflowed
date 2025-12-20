import { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp, Task, TaskStatus, TaskPriority, User } from '@/context/AppContext';
import { getDeadlineStatus, formatDeadline } from '@/lib/dateUtils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  MoreHorizontal, 
  Calendar, 
  User as UserIcon, 
  Trash2,
  CheckCircle2,
  Circle,
  Clock,
  ArrowUp,
  ArrowRight,
  ArrowDown,
  MessageSquare,
  Timer
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { TaskNotesDialog } from '@/components/TaskNotesDialog';
import { TimeTrackingDialog } from '@/components/TimeTrackingDialog';

interface TaskCardProps {
  task: Task;
  assignee?: User;
}

// Generate a consistent color based on user id
function getUserColor(userId: string): string {
  const colors = [
    'text-blue-500',
    'text-purple-500',
    'text-green-500',
    'text-orange-500',
    'text-pink-500',
    'text-cyan-500',
    'text-amber-500',
    'text-indigo-500',
  ];
  
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash) + userId.charCodeAt(i);
    hash = hash & hash;
  }
  
  return colors[Math.abs(hash) % colors.length];
}

export function TaskCard({ task, assignee }: TaskCardProps) {
  const { updateTask, deleteTask } = useApp();
  const [notesOpen, setNotesOpen] = useState(false);
  const [timeTrackingOpen, setTimeTrackingOpen] = useState(false);
  const deadlineStatus = getDeadlineStatus(task.deadline, task.status);

  const statusConfig = {
    'todo': { icon: Circle, label: 'To Do', variant: 'todo' as const },
    'in-progress': { icon: Clock, label: 'In Progress', variant: 'inProgress' as const },
    'done': { icon: CheckCircle2, label: 'Done', variant: 'done' as const },
  };

  const priorityConfig = {
    'low': { icon: ArrowDown, variant: 'low' as const },
    'medium': { icon: ArrowRight, variant: 'medium' as const },
    'high': { icon: ArrowUp, variant: 'high' as const },
  };

  const handleStatusChange = (newStatus: TaskStatus) => {
    updateTask(task.id, { status: newStatus });
  };

  const StatusIcon = statusConfig[task.status].icon;
  const PriorityIcon = priorityConfig[task.priority].icon;

  return (
    <>
      <motion.div
        layout
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -10 }}
        whileHover={{ scale: 1.01 }}
        className={cn(
          'bg-card border rounded-lg p-4 cursor-pointer group transition-all',
          deadlineStatus === 'overdue' && task.status !== 'done' && 'border-destructive/50',
          deadlineStatus === 'urgent' && task.status !== 'done' && 'border-warning/50',
          deadlineStatus !== 'overdue' && deadlineStatus !== 'urgent' && 'border-border hover:border-primary/30'
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 flex-1 min-w-0">
            {/* Status Icon */}
            <button 
              onClick={() => handleStatusChange(
                task.status === 'todo' ? 'in-progress' : 
                task.status === 'in-progress' ? 'done' : 'todo'
              )}
              className="mt-0.5 shrink-0"
            >
              <StatusIcon className={cn(
                'w-5 h-5 transition-colors',
                task.status === 'done' && 'text-success',
                task.status === 'in-progress' && 'text-warning',
                task.status === 'todo' && 'text-muted-foreground hover:text-foreground'
              )} />
            </button>
            
            <div className="flex-1 min-w-0">
              <h4 className={cn(
                'font-medium text-foreground truncate',
                task.status === 'done' && 'line-through text-muted-foreground'
              )}>
                {task.title}
              </h4>
              {task.description && (
                <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                  {task.description}
                </p>
              )}
              
              {/* Meta */}
              <div className="flex items-center flex-wrap gap-2 mt-3">
                <Badge variant={priorityConfig[task.priority].variant} className="gap-1">
                  <PriorityIcon className="w-3 h-3" />
                  {task.priority}
                </Badge>
                
                <div className={cn(
                  'flex items-center gap-1 text-xs px-2 py-0.5 rounded-full',
                  deadlineStatus === 'overdue' && task.status !== 'done' && 'bg-destructive/20 text-destructive',
                  deadlineStatus === 'urgent' && task.status !== 'done' && 'bg-warning/20 text-warning',
                  deadlineStatus === 'warning' && task.status !== 'done' && 'bg-warning/10 text-warning',
                  (deadlineStatus === 'normal' || task.status === 'done') && 'bg-secondary text-muted-foreground'
                )}>
                  <Calendar className="w-3 h-3" />
                  {formatDeadline(task.deadline)}
                </div>
                
                {assignee && (
                  <div className={cn(
                    'flex items-center gap-1.5 text-xs font-medium',
                    getUserColor(assignee.id)
                  )}>
                    <div className="w-5 h-5 rounded-full bg-current/20 flex items-center justify-center text-[10px] font-medium">
                      {assignee.avatar}
                    </div>
                    <span>{assignee.name.split(' ')[0]}</span>
                  </div>
                )}

                {/* Notes button */}
                <button
                  onClick={() => setNotesOpen(true)}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <MessageSquare className="w-3 h-3" />
                  <span>Notes</span>
                </button>

                {/* Time tracking button with hours display */}
                <button
                  onClick={() => setTimeTrackingOpen(true)}
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <Timer className="w-3 h-3" />
                  {task.actualHours !== null && task.estimatedHours !== null ? (
                    <span>{task.actualHours}h / {task.estimatedHours}h</span>
                  ) : task.estimatedHours !== null ? (
                    <span>Est: {task.estimatedHours}h</span>
                  ) : (
                    <span>Time</span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Actions */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-8 w-8 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <MoreHorizontal className="w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuItem onClick={() => handleStatusChange('todo')}>
                <Circle className="w-4 h-4 mr-2" /> Mark as To Do
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStatusChange('in-progress')}>
                <Clock className="w-4 h-4 mr-2" /> Mark In Progress
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleStatusChange('done')}>
                <CheckCircle2 className="w-4 h-4 mr-2" /> Mark as Done
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem 
                className="text-destructive focus:text-destructive"
                onClick={() => deleteTask(task.id)}
              >
                <Trash2 className="w-4 h-4 mr-2" /> Delete Task
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </motion.div>

      <TaskNotesDialog 
        task={task} 
        open={notesOpen} 
        onOpenChange={setNotesOpen} 
      />

      <TimeTrackingDialog
        task={task}
        open={timeTrackingOpen}
        onOpenChange={setTimeTrackingOpen}
      />
    </>
  );
}
