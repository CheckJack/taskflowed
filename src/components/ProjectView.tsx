import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp, Task } from '@/context/AppContext';
import { MilestoneCard } from '@/components/MilestoneCard';
import { CreateMilestoneDialog } from '@/components/CreateMilestoneDialog';
import { ProjectResources } from '@/components/ProjectResources';
import { CredentialsDialog } from '@/components/CredentialsDialog';
import { BudgetDialog } from '@/components/BudgetDialog';
import { TaskFilters, TaskFiltersState } from '@/components/TaskFilters';
import { ViewToggle, ViewMode } from '@/components/ViewToggle';
import { KanbanBoard } from '@/components/KanbanBoard';
import { CalendarView } from '@/components/CalendarView';
import { TaskCard } from '@/components/TaskCard';
import { Button } from '@/components/ui/button';
import { Plus, FolderKanban, FolderOpen, Key, DollarSign } from 'lucide-react';

export function ProjectView() {
  const { selectedProjectId, projects, milestones, tasks, filteredTasks, users } = useApp();
  const [showCreateMilestone, setShowCreateMilestone] = useState(false);
  const [showResources, setShowResources] = useState(false);
  const [showCredentials, setShowCredentials] = useState(false);
  const [showBudget, setShowBudget] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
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

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-6 space-y-6"
    >
      {/* Project Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between flex-wrap gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center"
              style={{ backgroundColor: project.color }}
            >
              <FolderKanban className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{project.name}</h1>
              <p className="text-muted-foreground">{project.description}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Button variant="outline" onClick={() => setShowResources(true)}>
            <FolderOpen className="w-4 h-4 mr-2" />
            Resources
          </Button>
          <Button variant="outline" onClick={() => setShowCredentials(true)}>
            <Key className="w-4 h-4 mr-2" />
            Credentials
          </Button>
          <Button variant="outline" onClick={() => setShowBudget(true)}>
            <DollarSign className="w-4 h-4 mr-2" />
            Budget
          </Button>
          <Button onClick={() => setShowCreateMilestone(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Milestone
          </Button>
        </div>
      </motion.div>

      {/* Filters and View Toggle */}
      <motion.div variants={itemVariants} className="flex items-center justify-between flex-wrap gap-4">
        <TaskFilters filters={filters} onFiltersChange={setFilters} />
        <ViewToggle view={viewMode} onViewChange={setViewMode} />
      </motion.div>

      {/* Content based on view mode */}
      <motion.div variants={itemVariants}>
        {viewMode === 'list' && (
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
                  />
                );
              })
            )}
          </div>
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

      <BudgetDialog
        open={showBudget}
        onOpenChange={setShowBudget}
        projectId={project.id}
      />
    </motion.div>
  );
}
