import { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { MilestoneCard } from '@/components/MilestoneCard';
import { CreateMilestoneDialog } from '@/components/CreateMilestoneDialog';
import { ProjectResources } from '@/components/ProjectResources';
import { Button } from '@/components/ui/button';
import { Plus, FolderKanban, FolderOpen } from 'lucide-react';

export function ProjectView() {
  const { selectedProjectId, projects, milestones, tasks } = useApp();
  const [showCreateMilestone, setShowCreateMilestone] = useState(false);
  const [showResources, setShowResources] = useState(false);

  const project = projects.find(p => p.id === selectedProjectId);
  const projectMilestones = milestones
    .filter(m => m.projectId === selectedProjectId)
    .sort((a, b) => a.order - b.order);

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

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-6 space-y-6"
    >
      {/* Project Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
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
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowResources(true)}>
            <FolderOpen className="w-4 h-4 mr-2" />
            Resources
          </Button>
          <Button onClick={() => setShowCreateMilestone(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Milestone
          </Button>
        </div>
      </motion.div>

      {/* Milestones */}
      <motion.div variants={itemVariants} className="space-y-4">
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
            const milestoneTasks = tasks.filter(t => t.milestoneId === milestone.id);
            return (
              <MilestoneCard
                key={milestone.id}
                milestone={milestone}
                tasks={milestoneTasks}
              />
            );
          })
        )}
      </motion.div>

      <CreateMilestoneDialog
        open={showCreateMilestone}
        onOpenChange={setShowCreateMilestone}
        projectId={project.id}
      />
    </motion.div>
  );
}
