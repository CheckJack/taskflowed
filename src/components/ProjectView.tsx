import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DragDropContext, DropResult } from '@hello-pangea/dnd';
import { useApp, Task } from '@/context/AppContext';
import { MilestoneCard } from '@/components/MilestoneCard';
import { CreateMilestoneDialog } from '@/components/CreateMilestoneDialog';
import { ProjectResources } from '@/components/ProjectResources';
import { CredentialsDialog } from '@/components/CredentialsDialog';
import { BudgetView } from '@/components/BudgetView';
import { TaskFilters, TaskFiltersState } from '@/components/TaskFilters';
import { ViewToggle, ViewMode } from '@/components/ViewToggle';
import { KanbanBoard } from '@/components/KanbanBoard';
import { CalendarView } from '@/components/CalendarView';
import { GanttChartView } from '@/components/GanttChartView';
import { TimelineView } from '@/components/TimelineView';
import { TaskCard } from '@/components/TaskCard';
import { BulkTaskOperations } from '@/components/BulkTaskOperations';
import { Button } from '@/components/ui/button';
import { Plus, FolderKanban, FolderOpen, Key, DollarSign } from 'lucide-react';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';

export function ProjectView() {
  const { selectedProjectId, projects, milestones, tasks, filteredTasks, users, updateTask, reorderTasks } = useApp();
  const { toast } = useToast();
  const [showCreateMilestone, setShowCreateMilestone] = useState(false);
  const [showResources, setShowResources] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [showBudget, setShowBudget] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedTasks, setSelectedTasks] = useState<string[]>([]);
  const [filters, setFilters] = useState<TaskFiltersState>({
    status: 'all',
    priority: 'all',
    assigneeId: 'all',
  });

  const project = projects.find(p => p.id === selectedProjectId);
  const projectMilestones = milestones
    .filter(m => m.projectId === selectedProjectId)
    .sort((a, b) => a.order - b.order);

  // Get filtered tasks for the current project
  const projectTasks = useMemo(() => {
    let result = filteredTasks.filter(t => t.projectId === selectedProjectId);

    // Apply additional filters
    if (filters.status !== 'all') {
      result = result.filter(t => t.status === filters.status);
    }
    if (filters.priority !== 'all') {
      result = result.filter(t => t.priority === filters.priority);
    }
    if (filters.assigneeId !== 'all') {
      if (filters.assigneeId === 'unassigned') {
        result = result.filter(t => !t.assigneeId);
      } else {
        result = result.filter(t => t.assigneeId === filters.assigneeId);
      }
    }

    return result;
  }, [filteredTasks, selectedProjectId, filters]);

  if (!project) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <FolderKanban className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-foreground mb-2">No Project Selected</h2>
          <p className="text-muted-foreground">Select a project from the sidebar to get started</p>
        </div>
      </div>
    );
  }

  if (showResources) {
    return (
      <ProjectResources 
        projectId={project.id} 
        onBack={() => setShowResources(false)} 
      />
    );
  }

  if (showBudget) {
    return (
      <BudgetView 
        projectId={project.id} 
        onBack={() => setShowBudget(false)} 
      />
    );
  }

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  // Filter tasks for milestones when in list view
  const getFilteredMilestoneTasks = (milestoneId: string) => {
    return projectTasks.filter(t => t.milestoneId === milestoneId);
  };

  // Handle drag and drop between milestones
  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;

    const taskId = result.draggableId;
    const sourceDroppableId = result.source.droppableId;
    const destDroppableId = result.destination.droppableId;

    // Extract milestone IDs from droppable IDs (format: "milestone-{id}")
    const sourceMilestoneId = sourceDroppableId.replace('milestone-', '');
    const destMilestoneId = destDroppableId.replace('milestone-', '');

    const task = projectTasks.find(t => t.id === taskId);
    if (!task) return;

    // If dropped in a different milestone, update milestone_id
    if (sourceMilestoneId !== destMilestoneId) {
      try {
        await api.updateTask(taskId, { milestone_id: destMilestoneId });
        await updateTask(taskId, { milestoneId: destMilestoneId });
        toast({
          title: 'Success',
          description: 'Task moved to milestone',
        });
      } catch (error: any) {
        toast({
          variant: 'destructive',
          title: 'Error',
          description: error.message || 'Failed to move task',
        });
        return;
      }
    }

    // Reorder tasks within the destination milestone
    const destMilestoneTasks = getFilteredMilestoneTasks(destMilestoneId);
    const sortedDestTasks = [...destMilestoneTasks].sort((a, b) => a.order - b.order);
    
    // If task was moved from another milestone, add it to the sorted list
    if (sourceMilestoneId !== destMilestoneId) {
      const taskWithNewMilestone = { ...task, milestoneId: destMilestoneId };
      sortedDestTasks.splice(result.destination.index, 0, taskWithNewMilestone);
    }

    await reorderTasks(
      taskId,
      task.status,
      result.source.index,
      result.destination.index,
      sortedDestTasks.filter(t => t.id !== taskId || sourceMilestoneId === destMilestoneId)
    );
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-4 sm:space-y-6"
    >
      {/* Project Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: project.color }}
            >
              <FolderKanban className="w-4 h-4 sm:w-5 sm:h-5 text-primary-foreground" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-foreground truncate">{project.name}</h1>
              <p className="text-sm text-muted-foreground truncate">{project.description}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" size="sm" className="text-xs sm:text-sm" onClick={() => setShowResources(true)}>
            <FolderOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            <span className="hidden xs:inline">Resources</span>
            <span className="xs:hidden">Files</span>
          </Button>
          <Button variant="outline" size="sm" className="text-xs sm:text-sm" onClick={() => setShowCredentials(true)}>
            <Key className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            <span className="hidden sm:inline">Credentials</span>
            <span className="sm:hidden">Keys</span>
          </Button>
          <Button variant="outline" size="sm" className="text-xs sm:text-sm" onClick={() => setShowBudget(true)}>
            <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            Budget
          </Button>
          <Button size="sm" className="text-xs sm:text-sm" onClick={() => setShowCreateMilestone(true)}>
            <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            <span className="hidden xs:inline">Add Milestone</span>
            <span className="xs:hidden">Add</span>
          </Button>
        </div>
      </motion.div>

      {/* Filters and View Toggle */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
        <TaskFilters filters={filters} onFiltersChange={setFilters} />
        <ViewToggle view={viewMode} onViewChange={setViewMode} />
      </motion.div>

      {/* Bulk Operations */}
      {viewMode === 'list' && selectedTasks.length > 0 && (
        <motion.div variants={itemVariants}>
          <BulkTaskOperations
            selectedTasks={selectedTasks}
            onSelectionChange={setSelectedTasks}
            tasks={projectTasks}
          />
        </motion.div>
      )}

      {/* Content based on view mode */}
      <motion.div variants={itemVariants}>
        {viewMode === 'list' && (
          <DragDropContext onDragEnd={handleDragEnd}>
            <div className="space-y-4">
              {projectMilestones.length === 0 ? (
                <div className="bg-card border border-border border-dashed rounded-xl p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mx-auto mb-4">
                    <Plus className="w-8 h-8 text-muted-foreground" />
                  </div>
                  <h3 className="text-lg font-semibold text-foreground mb-2">No milestones yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Create your first milestone to start organizing tasks
                  </p>
                  <Button onClick={() => setShowCreateMilestone(true)}>
                    <Plus className="w-4 h-4 mr-2" />
                    Create First Milestone
                  </Button>
                </div>
              ) : (
                projectMilestones.map((milestone) => {
                  const milestoneTasks = getFilteredMilestoneTasks(milestone.id);
                  return (
                    <MilestoneCard
                      key={milestone.id}
                      milestone={milestone}
                      tasks={milestoneTasks}
                      selectedTasks={selectedTasks}
                      onTaskSelect={(taskId, isSelected) => {
                        if (isSelected) {
                          setSelectedTasks(prev => [...prev, taskId]);
                        } else {
                          setSelectedTasks(prev => prev.filter(id => id !== taskId));
                        }
                      }}
                    />
                  );
                })
              )}
            </div>
          </DragDropContext>
        )}

        {viewMode === 'grid' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <AnimatePresence mode="popLayout">
              {projectTasks.map((task) => {
                const assignee = users.find(u => u.id === task.assigneeId);
                return <TaskCard key={task.id} task={task} assignee={assignee} />;
              })}
            </AnimatePresence>
            {projectTasks.length === 0 && (
              <div className="col-span-full text-center py-12 text-muted-foreground">
                No tasks match the current filters
              </div>
            )}
          </div>
        )}

        {viewMode === 'kanban' && <KanbanBoard tasks={projectTasks} />}

        {viewMode === 'calendar' && <CalendarView tasks={projectTasks} />}

        {viewMode === 'gantt' && <GanttChartView tasks={projectTasks} />}

        {viewMode === 'timeline' && (
          <TimelineView 
            tasks={projectTasks} 
            milestones={projectMilestones}
          />
        )}
      </motion.div>

      <CreateMilestoneDialog
        open={showCreateMilestone}
        onOpenChange={setShowCreateMilestone}
        projectId={project.id}
      />

      <CredentialsDialog
        open={showCredentials}
        onOpenChange={setShowCredentials}
        projectId={project.id}
      />
    </motion.div>
  );
}
