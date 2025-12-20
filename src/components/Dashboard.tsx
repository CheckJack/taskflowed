import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { getTaskProgress, getDeadlineStatus } from '@/lib/dateUtils';
import { CheckCircle2, Clock, AlertTriangle, TrendingUp, Users, Target, Zap } from 'lucide-react';
import { cn } from '@/lib/utils';

export function Dashboard() {
  const { projects, milestones, tasks, users } = useApp();

  const allTaskStats = getTaskProgress(tasks);
  const completionRate = allTaskStats.total > 0 
    ? Math.round((allTaskStats.done / allTaskStats.total) * 100) 
    : 0;

  const overdueTasks = tasks.filter(
    t => getDeadlineStatus(t.deadline, t.status) === 'overdue'
  );

  const urgentTasks = tasks.filter(
    t => getDeadlineStatus(t.deadline, t.status) === 'urgent'
  );

  const stats = [
    {
      label: 'Total Tasks',
      value: allTaskStats.total,
      icon: Target,
      color: 'from-primary to-[hsl(180_70%_45%)]',
    },
    {
      label: 'Completed',
      value: allTaskStats.done,
      icon: CheckCircle2,
      color: 'from-success to-[hsl(140_70%_35%)]',
    },
    {
      label: 'In Progress',
      value: allTaskStats.inProgress,
      icon: Clock,
      color: 'from-warning to-[hsl(30_80%_45%)]',
    },
    {
      label: 'Overdue',
      value: overdueTasks.length,
      icon: AlertTriangle,
      color: 'from-destructive to-[hsl(10_70%_45%)]',
    },
  ];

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
      className="p-4 sm:p-6 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants}>
        <h1 className="text-xl sm:text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Track your projects and team progress
        </p>
      </motion.div>

      {/* Stats Grid */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {stats.map((stat, index) => (
          <motion.div
            key={stat.label}
            variants={itemVariants}
            whileHover={{ scale: 1.02 }}
            className="bg-card border border-border rounded-xl p-3 sm:p-5 relative overflow-hidden group"
          >
            <div className="relative z-10">
              <div className={cn(
                'w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-gradient-to-br flex items-center justify-center mb-2 sm:mb-3',
                stat.color
              )}>
                <stat.icon className="w-4 h-4 sm:w-5 sm:h-5 text-primary-foreground" />
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-foreground">{stat.value}</p>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1">{stat.label}</p>
            </div>
            <div className={cn(
              'absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-5 transition-opacity',
              stat.color
            )} />
          </motion.div>
        ))}
      </motion.div>

      {/* Progress Overview */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Completion Rate */}
        <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Overall Progress</h3>
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24">
              <svg className="w-24 h-24 -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  className="fill-none stroke-secondary"
                  strokeWidth="8"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="40"
                  className="fill-none stroke-primary"
                  strokeWidth="8"
                  strokeDasharray={`${completionRate * 2.51} 251`}
                  strokeLinecap="round"
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-bold text-foreground">{completionRate}%</span>
              </div>
            </div>
            <div className="flex-1 space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full bg-success" />
                <span className="text-muted-foreground">Done</span>
                <span className="ml-auto font-medium text-foreground">{allTaskStats.done}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full bg-warning" />
                <span className="text-muted-foreground">In Progress</span>
                <span className="ml-auto font-medium text-foreground">{allTaskStats.inProgress}</span>
              </div>
              <div className="flex items-center gap-2 text-sm">
                <div className="w-3 h-3 rounded-full bg-muted-foreground" />
                <span className="text-muted-foreground">Todo</span>
                <span className="ml-auto font-medium text-foreground">{allTaskStats.todo}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Team Activity */}
        <div className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-semibold text-sm sm:text-base text-foreground">Team Members</h3>
            <Users className="w-5 h-5 text-primary" />
          </div>
          <div className="space-y-3">
            {users.map((user) => {
              const userTasks = tasks.filter(t => t.assigneeId === user.id);
              const userDone = userTasks.filter(t => t.status === 'done').length;
              const progress = userTasks.length > 0 
                ? Math.round((userDone / userTasks.length) * 100)
                : 0;

              return (
                <div key={user.id} className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center text-xs font-medium text-secondary-foreground">
                    {user.avatar}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{user.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="flex-1 h-1.5 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                      <span className="text-xs text-muted-foreground">{userDone}/{userTasks.length}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Projects Overview */}
      <motion.div variants={itemVariants}>
        <h3 className="font-semibold text-sm sm:text-base text-foreground mb-3 sm:mb-4">Active Projects</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
          {projects.map((project) => {
            const projectTasks = tasks.filter(t => t.projectId === project.id);
            const projectMilestones = milestones.filter(m => m.projectId === project.id);
            const progress = getTaskProgress(projectTasks);
            const completionPercent = progress.total > 0 
              ? Math.round((progress.done / progress.total) * 100)
              : 0;

            return (
              <motion.div
                key={project.id}
                whileHover={{ scale: 1.01 }}
                className="bg-card border border-border rounded-xl p-4 sm:p-5 cursor-pointer group"
              >
                <div className="flex items-start gap-3">
                  <div
                    className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg flex items-center justify-center shrink-0"
                    style={{ backgroundColor: project.color }}
                  >
                    <Zap className="w-4 h-4 sm:w-5 sm:h-5 text-primary-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-sm sm:text-base text-foreground group-hover:text-primary transition-colors truncate">
                      {project.name}
                    </h4>
                    <p className="text-xs sm:text-sm text-muted-foreground truncate">
                      {project.description}
                    </p>
                  </div>
                </div>
                <div className="mt-3 sm:mt-4">
                  <div className="flex items-center justify-between text-xs sm:text-sm mb-2">
                    <span className="text-muted-foreground">Progress</span>
                    <span className="font-medium text-foreground">{completionPercent}%</span>
                  </div>
                  <div className="h-1.5 sm:h-2 bg-secondary rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ 
                        width: `${completionPercent}%`,
                        backgroundColor: project.color 
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-3 sm:gap-4 mt-2 sm:mt-3 text-xs text-muted-foreground">
                    <span>{projectMilestones.length} milestones</span>
                    <span>{projectTasks.length} tasks</span>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.div>

      {/* Urgent Tasks */}
      {urgentTasks.length > 0 && (
        <motion.div variants={itemVariants}>
          <h3 className="font-semibold text-sm sm:text-base text-foreground mb-3 sm:mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />
            Tasks Requiring Attention
          </h3>
          <div className="space-y-2">
            {urgentTasks.map((task) => (
              <div
                key={task.id}
                className="bg-warning/10 border border-warning/20 rounded-lg p-3 sm:p-4 flex items-center gap-3"
              >
                <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-warning shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm sm:text-base text-foreground truncate">{task.title}</p>
                  <p className="text-xs sm:text-sm text-muted-foreground">Due today or tomorrow</p>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}
    </motion.div>
  );
}
