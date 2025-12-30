import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Droppable, Draggable } from '@hello-pangea/dnd';
import { useApp, Milestone, Task } from '@/context/AppContext';
import { getMilestoneProgress, formatDeadline, getDeadlineStatus } from '@/lib/dateUtils';
import { TaskCard } from './TaskCard';
import { CreateTaskDialog } from './CreateTaskDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  ChevronDown, 
  ChevronRight, 
  Plus, 
  Calendar,
  Target,
  Trash2,
  GripVertical
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface MilestoneCardProps {
  milestone: Milestone;
  tasks: Task[];
  selectedTasks?: string[];
  onTaskSelect?: (taskId: string, isSelected: boolean) => void;
}

export function MilestoneCard({ milestone, tasks, selectedTasks = [], onTaskSelect }: MilestoneCardProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const { users, deleteMilestone } = useApp();

  const progress = getMilestoneProgress(tasks);
  const deadlineStatus = getDeadlineStatus(milestone.deadline, progress === 100 ? 'done' : 'todo');
  
  const todoTasks = tasks.filter(t => t.status === 'todo');
  const inProgressTasks = tasks.filter(t => t.status === 'in-progress');
  const doneTasks = tasks.filter(t => t.status === 'done');

  // Sort tasks by order for display
  const sortedTasks = [...tasks].sort((a, b) => a.order - b.order);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-card border border-border rounded-xl overflow-hidden"
    >
      {/* Header */}
      <div 
        className="p-4 cursor-pointer hover:bg-accent/30 transition-colors"
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-3">
          <button className="shrink-0">
            {isExpanded ? (
              <ChevronDown className="w-5 h-5 text-muted-foreground" />
            ) : (
              <ChevronRight className="w-5 h-5 text-muted-foreground" />
            )}
          </button>
          
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              <h3 className="font-semibold text-foreground truncate">{milestone.title}</h3>
              <Badge variant={progress === 100 ? 'done' : 'secondary'} className="ml-2">
                {progress}%
              </Badge>
            </div>
            {milestone.description && (
              <p className="text-sm text-muted-foreground mt-1 truncate">
                {milestone.description}
              </p>
            )}
          </div>

          <div className="flex items-center gap-4 shrink-0">
            {/* Task counts */}
            <div className="hidden md:flex items-center gap-3 text-xs">
              <span className="text-muted-foreground">{todoTasks.length} todo</span>
              <span className="text-warning">{inProgressTasks.length} in progress</span>
              <span className="text-success">{doneTasks.length} done</span>
            </div>
            
            {/* Deadline */}
            <div className={cn(
              'flex items-center gap-1 text-xs px-2 py-1 rounded-md',
              deadlineStatus === 'overdue' && 'bg-destructive/20 text-destructive',
              deadlineStatus === 'urgent' && 'bg-warning/20 text-warning',
              deadlineStatus === 'warning' && 'bg-warning/10 text-warning',
              deadlineStatus === 'normal' && 'bg-secondary text-muted-foreground'
            )}>
              <Calendar className="w-3 h-3" />
              {formatDeadline(milestone.deadline)}
            </div>

            {/* Add Task Button */}
            <Button 
              variant="ghost" 
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                setShowCreateTask(true);
              }}
              className="gap-1"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden md:inline">Add Task</span>
            </Button>
            
            {/* Delete Milestone Button */}
            <Button 
              variant="ghost" 
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                setShowDeleteDialog(true);
              }}
              className="text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-3 ml-8">
          <div className="h-1.5 bg-secondary rounded-full overflow-hidden">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${progress}%` }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="h-full bg-primary rounded-full"
            />
          </div>
        </div>
      </div>

      {/* Tasks */}
      <AnimatePresence>
        {isExpanded && tasks.length > 0 && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="border-t border-border"
          >
            <Droppable droppableId={`milestone-${milestone.id}`}>
              {(provided, snapshot) => (
                <div 
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className={cn(
                    "p-4 space-y-2 transition-colors",
                    snapshot.isDraggingOver && "bg-primary/5"
                  )}
                >
                  {sortedTasks.map((task, index) => {
                    const assignee = users.find(u => u.id === task.assigneeId);
                    const isSelected = selectedTasks.includes(task.id);
                    return (
                      <Draggable key={task.id} draggableId={task.id} index={index}>
                        {(provided, snapshot) => (
                          <div
                            ref={provided.innerRef}
                            {...provided.draggableProps}
                            className={cn(
                              "flex items-center gap-2 group",
                              snapshot.isDragging && "opacity-90",
                              isSelected && "bg-primary/10 rounded-lg p-2"
                            )}
                          >
                            {onTaskSelect && (
                              <Checkbox
                                checked={isSelected}
                                onCheckedChange={(checked) => {
                                  onTaskSelect(task.id, checked === true);
                                }}
                                onClick={(e) => e.stopPropagation()}
                                className="shrink-0"
                              />
                            )}
                            <div
                              {...provided.dragHandleProps}
                              className="opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing p-1"
                            >
                              <GripVertical className="w-4 h-4 text-muted-foreground" />
                            </div>
                            <div className="flex-1">
                              <TaskCard task={task} assignee={assignee} />
                            </div>
                          </div>
                        )}
                      </Draggable>
                    );
                  })}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Empty State */}
      {isExpanded && tasks.length === 0 && (
        <div className="border-t border-border p-8 text-center">
          <p className="text-muted-foreground mb-4">No tasks in this milestone yet</p>
          <Button variant="outline" onClick={() => setShowCreateTask(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add First Task
          </Button>
        </div>
      )}

      <CreateTaskDialog
        open={showCreateTask}
        onOpenChange={setShowCreateTask}
        milestoneId={milestone.id}
        projectId={milestone.projectId}
      />

      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Milestone</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{milestone.title}"? All tasks in this milestone will also be deleted. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction 
              onClick={() => deleteMilestone(milestone.id)} 
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
