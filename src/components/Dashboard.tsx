import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useApp } from '@/context/AppContext';
import { getTaskProgress, getDeadlineStatus, formatDeadline } from '@/lib/dateUtils';
import { CheckCircle2, Clock, AlertTriangle, TrendingUp, Users, Target, Zap, FolderKanban, Plus, Loader2, FileText, Calendar, Activity, BarChart3, Settings2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { CreateTaskDialog } from '@/components/CreateTaskDialog';
import { CreateMeetingDialog } from '@/components/CreateMeetingDialog';
import { CreateNoteDialog } from '@/components/CreateNoteDialog';
import { api } from '@/lib/api';
import { supabase } from '@/integrations/supabase/client';
import { format, differenceInDays, isToday, isTomorrow, addDays } from 'date-fns';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useToast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ActivityLog {
  id: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  entity_name?: string;
  user_id: string;
  created_at: string;
}

interface WidgetConfig {
  id: string;
  enabled: boolean;
  order: number;
}

const WIDGET_IDS = {
  QUICK_ACTIONS: 'quick-actions',
  RECENT_ACTIVITY: 'recent-activity',
  UPCOMING_DEADLINES: 'upcoming-deadlines',
  PROJECT_HEALTH: 'project-health',
  STATS: 'stats',
  PROGRESS: 'progress',
  TEAM: 'team',
  PROJECTS: 'projects',
  URGENT_TASKS: 'urgent-tasks',
};

export function Dashboard() {
  const { projects, milestones, tasks, users, setSelectedProjectId, loading, meetings, currentUser, refreshData } = useApp();
  const [, setSearchParams] = useSearchParams();
  const { toast } = useToast();
  
  // Dialog states
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showCreateMeeting, setShowCreateMeeting] = useState(false);
  const [showCreateNote, setShowCreateNote] = useState(false);
  
  // Activity feed state
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(false);
  
  // Widget customization
  const [widgets, setWidgets] = useState<WidgetConfig[]>(() => {
    const saved = localStorage.getItem('dashboard-widgets');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch {
        // Fallback to default
      }
    }
    return Object.values(WIDGET_IDS).map((id, index) => ({
      id,
      enabled: true,
      order: index,
    }));
  });

  // Save widget configuration
  useEffect(() => {
    localStorage.setItem('dashboard-widgets', JSON.stringify(widgets));
  }, [widgets]);

  // Fetch activity logs
  const fetchActivityLogs = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const data = await api.getActivityLogs();
      const logs = Array.isArray(data) ? data : [];
      // Sort by created_at descending and limit to 20 most recent
      const sorted = logs
        .sort((a: ActivityLog, b: ActivityLog) => 
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        .slice(0, 20);
      setActivityLogs(sorted);
    } catch (error) {
      console.error('Error fetching activity logs:', error);
    } finally {
      setLoadingActivity(false);
    }
  }, []);

  useEffect(() => {
    fetchActivityLogs();
    // Refresh activity logs periodically
    const interval = setInterval(fetchActivityLogs, 30000); // Every 30 seconds
    return () => clearInterval(interval);
  }, [fetchActivityLogs]);

  // Memoize expensive calculations for performance
  const allTaskStats = useMemo(() => getTaskProgress(tasks), [tasks]);
  
  const completionRate = useMemo(() => 
    allTaskStats.total > 0 
      ? Math.round((allTaskStats.done / allTaskStats.total) * 100) 
      : 0,
    [allTaskStats]
  );

  const overdueTasks = useMemo(() => 
    tasks.filter(t => getDeadlineStatus(t.deadline, t.status) === 'overdue'),
    [tasks]
  );

  const urgentTasks = useMemo(() => 
    tasks.filter(t => getDeadlineStatus(t.deadline, t.status) === 'urgent'),
    [tasks]
  );

  // Upcoming deadlines (next 7 days)
  const upcomingDeadlines = useMemo(() => {
    const now = new Date();
    const nextWeek = addDays(now, 7);
    return [...tasks, ...milestones]
      .map(item => ({
        ...item,
        type: 'deadline' in item ? 'milestone' : 'task',
        deadline: 'deadline' in item ? item.deadline : (item as any).deadline,
      }))
      .filter(item => {
        const deadline = new Date(item.deadline);
        return deadline >= now && deadline <= nextWeek && (item.type === 'milestone' || (item as any).status !== 'done');
      })
      .sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime())
      .slice(0, 10);
  }, [tasks, milestones]);

  // Project health data
  const [projectHealth, setProjectHealth] = useState<any[]>([]);

  useEffect(() => {
    const fetchProjectHealth = async () => {
      const healthData = await Promise.all(projects.map(async (project) => {
        const projectTasks = tasks.filter(t => t.projectId === project.id);
        const projectMilestones = milestones.filter(m => m.projectId === project.id);
        const progress = getTaskProgress(projectTasks);
        const completionPercent = progress.total > 0 
          ? Math.round((progress.done / progress.total) * 100)
          : 0;

        // Fetch budget data
        let budgetUsed = 0;
        let budgetTotal = 0;
        try {
          const { data: budgetData } = await supabase
            .from('projects')
            .select('budget_amount, budget_currency')
            .eq('id', project.id)
            .maybeSingle();
          
          budgetTotal = budgetData?.budget_amount || 0;
          
          // Fetch expenses
          const { data: expenses } = await supabase
            .from('expenses')
            .select('amount')
            .eq('project_id', project.id);
          
          budgetUsed = expenses?.reduce((sum, e) => sum + (Number(e.amount) || 0), 0) || 0;
        } catch (error) {
          console.error('Error fetching budget data:', error);
        }

        // Timeline health (based on milestones and task deadlines)
        const upcomingMilestones = projectMilestones.filter(m => {
          const deadline = new Date(m.deadline);
          return deadline >= new Date() && deadline <= addDays(new Date(), 30);
        });
        const overdueMilestones = projectMilestones.filter(m => {
          const deadline = new Date(m.deadline);
          return deadline < new Date() && progress.done < progress.total;
        });

        // Resource utilization (tasks per assignee)
        const assignees = new Set(projectTasks.map(t => t.assigneeId).filter(Boolean));
        const resourceUtilization = assignees.size > 0 
          ? projectTasks.length / assignees.size 
          : 0;

        return {
          project,
          completionPercent,
          budgetUsed,
          budgetTotal,
          budgetPercent: budgetTotal > 0 ? (budgetUsed / budgetTotal) * 100 : 0,
          timelineHealth: overdueMilestones.length === 0 && upcomingMilestones.length > 0 ? 'good' : overdueMilestones.length > 0 ? 'at-risk' : 'neutral',
          resourceUtilization,
        };
      }));
      setProjectHealth(healthData);
    };

    if (projects.length > 0) {
      fetchProjectHealth();
    } else {
      setProjectHealth([]);
    }
  }, [projects, tasks, milestones]);

  const stats = useMemo(() => [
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
  ], [allTaskStats, overdueTasks.length]);

  const handleUrgentTaskClick = (task: typeof urgentTasks[0]) => {
    setSelectedProjectId(task.projectId);
    setSearchParams({ view: 'project' }, { replace: true });
  };

  const handleCreateProject = () => {
    setSearchParams({ view: 'project' }, { replace: true });
  };

  const toggleWidget = (widgetId: string) => {
    setWidgets(prev => prev.map(w => 
      w.id === widgetId ? { ...w, enabled: !w.enabled } : w
    ));
  };

  const getActivityIcon = (action: string, entityType: string) => {
    if (entityType === 'task') return Target;
    if (entityType === 'meeting') return Calendar;
    if (entityType === 'note') return FileText;
    if (entityType === 'project') return FolderKanban;
    return Activity;
  };

  const getActivityText = (log: ActivityLog) => {
    const user = users.find(u => u.id === log.user_id);
    const userName = user?.name || 'Someone';
    const entityName = log.entity_name || 'item';
    
    const actionMap: Record<string, string> = {
      'created': 'created',
      'updated': 'updated',
      'deleted': 'deleted',
      'completed': 'completed',
      'assigned': 'assigned',
    };
    
    const actionText = actionMap[log.action.toLowerCase()] || log.action;
    return `${userName} ${actionText} ${entityName}`;
  };

  // Filter and sort widgets
  const enabledWidgets = widgets
    .filter(w => w.enabled)
    .sort((a, b) => a.order - b.order);

  const handleNoteCreate = async (data: { title: string; content: string; is_private: boolean; project_id?: string; tags?: string[] }) => {
    try {
      await api.createNote(data);
      await refreshData();
      await fetchActivityLogs();
      setShowCreateNote(false);
      toast({
        title: 'Note created',
        description: 'Your note has been created successfully.',
      });
    } catch (error: any) {
      console.error('Error creating note:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to create note',
        variant: 'destructive',
      });
    }
  };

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

  // Loading state
  if (loading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-4 sm:space-y-6"
    >
      {/* Header with Settings */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track your projects and team progress
          </p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <Settings2 className="w-4 h-4 mr-2" />
              Customize
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            {widgets.map((widget) => (
              <DropdownMenuItem
                key={widget.id}
                onClick={() => toggleWidget(widget.id)}
                className="flex items-center justify-between"
              >
                <span>{widget.id.replace(/-/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}</span>
                {widget.enabled && <CheckCircle2 className="w-4 h-4 text-primary" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </motion.div>

      {/* Quick Actions */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.QUICK_ACTIONS) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <h3 className="font-semibold text-sm sm:text-base text-foreground mb-4">Quick Actions</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button
              onClick={() => setShowCreateTask(true)}
              className="h-auto py-4 flex flex-col items-center gap-2"
              variant="outline"
            >
              <Target className="w-6 h-6" />
              <span>Create Task</span>
            </Button>
            <Button
              onClick={() => setShowCreateMeeting(true)}
              className="h-auto py-4 flex flex-col items-center gap-2"
              variant="outline"
            >
              <Calendar className="w-6 h-6" />
              <span>Schedule Meeting</span>
            </Button>
            <Button
              onClick={() => setShowCreateNote(true)}
              className="h-auto py-4 flex flex-col items-center gap-2"
              variant="outline"
            >
              <FileText className="w-6 h-6" />
              <span>Add Note</span>
            </Button>
          </div>
        </motion.div>
      )}

      {/* Stats Grid */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.STATS) && (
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
      )}

      {/* Recent Activity Feed */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.RECENT_ACTIVITY) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Recent Activity</h3>
            <Activity className="w-5 h-5 text-primary" />
          </div>
          <ScrollArea className="h-[300px]">
            {loadingActivity ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : activityLogs.length > 0 ? (
              <div className="space-y-3">
                {activityLogs.map((log) => {
                  const ActivityIcon = getActivityIcon(log.action, log.entity_type);
                  return (
                    <div key={log.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-secondary/50 transition-colors">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center shrink-0 mt-0.5">
                        <ActivityIcon className="w-4 h-4 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">{getActivityText(log)}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {format(new Date(log.created_at), 'MMM d, yyyy h:mm a')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <Activity className="w-12 h-12 text-muted-foreground mb-3" />
                <p className="text-muted-foreground">No recent activity</p>
              </div>
            )}
          </ScrollArea>
        </motion.div>
      )}

      {/* Upcoming Deadlines */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.UPCOMING_DEADLINES) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Upcoming Deadlines</h3>
            <Clock className="w-5 h-5 text-primary" />
          </div>
          {upcomingDeadlines.length > 0 ? (
            <div className="space-y-2">
              {upcomingDeadlines.map((item, index) => {
                const deadline = new Date(item.deadline);
                const daysUntil = differenceInDays(deadline, new Date());
                const isUrgent = daysUntil <= 2;
                const project = projects.find(p => p.id === (item as any).projectId);
                
                return (
                  <div
                    key={`${item.type}-${(item as any).id || index}`}
                    className={cn(
                      "flex items-center justify-between p-3 rounded-lg border",
                      isUrgent ? "bg-warning/10 border-warning/20" : "bg-secondary/30 border-border"
                    )}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <div className={cn(
                        "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
                        isUrgent ? "bg-warning/20" : "bg-primary/10"
                      )}>
                        {item.type === 'milestone' ? (
                          <Target className={cn("w-4 h-4", isUrgent ? "text-warning" : "text-primary")} />
                        ) : (
                          <CheckCircle2 className={cn("w-4 h-4", isUrgent ? "text-warning" : "text-primary")} />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {(item as any).title || (item as any).name}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant={isUrgent ? "destructive" : "secondary"} className="text-xs">
                            {isToday(deadline) ? 'Today' : isTomorrow(deadline) ? 'Tomorrow' : `${daysUntil} days`}
                          </Badge>
                          {project && (
                            <span className="text-xs text-muted-foreground truncate">{project.name}</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Clock className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No upcoming deadlines</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Project Health Indicators */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.PROJECT_HEALTH) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Project Health</h3>
            <BarChart3 className="w-5 h-5 text-primary" />
          </div>
          {projectHealth.length > 0 ? (
            <div className="space-y-4">
              {projectHealth.map((health) => (
                <div key={health.project.id} className="border border-border rounded-lg p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="font-medium text-foreground">{health.project.name}</h4>
                    <Badge 
                      variant={
                        health.timelineHealth === 'good' ? 'default' : 
                        health.timelineHealth === 'at-risk' ? 'destructive' : 'secondary'
                      }
                    >
                      {health.timelineHealth === 'good' ? 'On Track' : 
                       health.timelineHealth === 'at-risk' ? 'At Risk' : 'Neutral'}
                    </Badge>
                  </div>
                  
                  {/* Timeline Progress */}
                  <div>
                    <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                      <span>Completion</span>
                      <span>{health.completionPercent}%</span>
                    </div>
                    <Progress value={health.completionPercent} className="h-2" />
                  </div>

                  {/* Budget Health */}
                  {health.budgetTotal > 0 && (
                    <div>
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                        <span>Budget Utilization</span>
                        <span className={cn(
                          health.budgetPercent > 90 ? 'text-destructive' :
                          health.budgetPercent > 75 ? 'text-warning' : 'text-muted-foreground'
                        )}>
                          {health.budgetPercent.toFixed(1)}%
                        </span>
                      </div>
                      <Progress 
                        value={Math.min(health.budgetPercent, 100)} 
                        className={cn(
                          "h-2",
                          health.budgetPercent > 90 && "bg-destructive",
                          health.budgetPercent > 75 && health.budgetPercent <= 90 && "bg-warning"
                        )}
                      />
                      <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                        <span>${health.budgetUsed.toFixed(2)} spent</span>
                        <span>${health.budgetTotal.toFixed(2)} budget</span>
                      </div>
                    </div>
                  )}

                  {/* Resource Utilization */}
                  <div className="flex items-center gap-2 text-xs">
                    <Users className="w-3 h-3 text-muted-foreground" />
                    <span className="text-muted-foreground">
                      {health.resourceUtilization.toFixed(1)} tasks per assignee
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <BarChart3 className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No project data available</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Progress Overview */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.PROGRESS) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-foreground">Overall Progress</h3>
            <TrendingUp className="w-5 h-5 text-primary" />
          </div>
          {allTaskStats.total > 0 ? (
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
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Target className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground mb-2">No tasks yet</p>
              <p className="text-sm text-muted-foreground">Create your first task to get started</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Team Activity */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.TEAM) && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-4 sm:p-6">
          <div className="flex items-center justify-between mb-3 sm:mb-4">
            <h3 className="font-semibold text-sm sm:text-base text-foreground">Team Members</h3>
            <Users className="w-5 h-5 text-primary" />
          </div>
          {users.length > 0 ? (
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
          ) : (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <Users className="w-12 h-12 text-muted-foreground mb-3" />
              <p className="text-muted-foreground">No team members</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Projects Overview */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.PROJECTS) && (
        <motion.div variants={itemVariants}>
          <h3 className="font-semibold text-sm sm:text-base text-foreground mb-3 sm:mb-4">Active Projects</h3>
          {projects.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {projects.map((project) => {
                const projectTasks = tasks.filter(t => t.projectId === project.id);
                const projectMilestones = milestones.filter(m => m.projectId === project.id);
                const progress = getTaskProgress(projectTasks);
                const completionPercent = progress.total > 0 
                  ? Math.round((progress.done / progress.total) * 100)
                  : 0;

                const handleProjectClick = () => {
                  setSelectedProjectId(project.id);
                  setSearchParams({ view: 'project' }, { replace: true });
                };

                return (
                  <motion.div
                    key={project.id}
                    whileHover={{ scale: 1.01 }}
                    onClick={handleProjectClick}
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
          ) : (
            <div className="bg-card border border-dashed border-border rounded-xl p-8 sm:p-12 flex flex-col items-center justify-center text-center">
              <FolderKanban className="w-16 h-16 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No projects yet</h3>
              <p className="text-muted-foreground mb-6 max-w-md">
                Create your first project to start organizing tasks and milestones
              </p>
              <Button onClick={handleCreateProject}>
                <Plus className="w-4 h-4 mr-2" />
                Create Your First Project
              </Button>
            </div>
          )}
        </motion.div>
      )}

      {/* Urgent Tasks */}
      {enabledWidgets.find(w => w.id === WIDGET_IDS.URGENT_TASKS) && (
        <motion.div variants={itemVariants}>
          <h3 className="font-semibold text-sm sm:text-base text-foreground mb-3 sm:mb-4 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />
            Tasks Requiring Attention
          </h3>
          {urgentTasks.length > 0 ? (
            <div className="space-y-2">
              {urgentTasks.map((task) => {
                const project = projects.find(p => p.id === task.projectId);
                return (
                  <motion.div
                    key={task.id}
                    whileHover={{ scale: 1.01 }}
                    onClick={() => handleUrgentTaskClick(task)}
                    className="bg-warning/10 border border-warning/20 rounded-lg p-3 sm:p-4 flex items-center gap-3 cursor-pointer group hover:bg-warning/20 transition-colors"
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleUrgentTaskClick(task);
                      }
                    }}
                  >
                    <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-warning shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-sm sm:text-base text-foreground truncate group-hover:text-warning transition-colors">
                        {task.title}
                      </p>
                      <p className="text-xs sm:text-sm text-muted-foreground">
                        {formatDeadline(task.deadline)} {project && `• ${project.name}`}
                      </p>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          ) : (
            <div className="bg-warning/5 border border-warning/10 rounded-lg p-6 text-center">
              <Clock className="w-8 h-8 text-warning/50 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No urgent tasks at the moment</p>
            </div>
          )}
        </motion.div>
      )}

      {/* Dialogs */}
      <CreateTaskDialog 
        open={showCreateTask} 
        onOpenChange={(open) => {
          setShowCreateTask(open);
          if (!open) {
            refreshData();
            fetchActivityLogs();
          }
        }}
      />
      <CreateMeetingDialog 
        open={showCreateMeeting} 
        onOpenChange={(open) => {
          setShowCreateMeeting(open);
          if (!open) {
            refreshData();
            fetchActivityLogs();
          }
        }}
      />
      <CreateNoteDialog 
        open={showCreateNote} 
        onOpenChange={setShowCreateNote}
        onCreate={handleNoteCreate}
        projects={projects}
      />
    </motion.div>
  );
}
