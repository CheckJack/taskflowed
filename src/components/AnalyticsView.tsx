import { useState, useMemo, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
  LineChart,
  Line,
  ComposedChart,
} from 'recharts';
import {
  Download,
  TrendingUp,
  Users,
  Clock,
  CheckCircle2,
  AlertCircle,
  BarChart3,
  Loader2,
  Target,
  Timer,
  CalendarIcon,
  DollarSign,
  FileText,
  Zap,
  TrendingDown,
  Wallet,
  Settings,
  GitCompare,
  Rocket,
  Activity,
} from 'lucide-react';
import { format, subDays, eachDayOfInterval, isSameDay, differenceInDays, addDays, startOfDay, endOfDay, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';

interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  details: any;
  created_at: string;
}

interface Expense {
  id: string;
  project_id: string;
  amount: number;
  created_at: string;
}

type DateRange = {
  from: Date | undefined;
  to: Date | undefined;
};

type ComparisonType = 'projects' | 'teams';

export function AnalyticsView() {
  const { projects, tasks, milestones, users, selectedProjectId, setSelectedProjectId, loading: appLoading } = useApp();
  const [timeRange, setTimeRange] = useState('30');
  const [customDateRange, setCustomDateRange] = useState<DateRange>({ from: undefined, to: undefined });
  const [useCustomRange, setUseCustomRange] = useState(false);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [comparisonType, setComparisonType] = useState<ComparisonType>('projects');
  const [selectedProjects, setSelectedProjects] = useState<string[]>([]);
  const [selectedTeams, setSelectedTeams] = useState<string[]>([]);
  const [showReportBuilder, setShowReportBuilder] = useState(false);
  const [reportConfig, setReportConfig] = useState({
    includeCharts: true,
    includeMetrics: true,
    includePredictions: true,
    includeCosts: true,
  });

  const selectedProject = projects.find((p) => p.id === selectedProjectId);
  const projectTasks = selectedProjectId
    ? tasks.filter((t) => t.projectId === selectedProjectId)
    : tasks;

  // Get date range based on selection
  const getDateRange = useMemo(() => {
    if (useCustomRange && customDateRange.from && customDateRange.to) {
      return {
        start: startOfDay(customDateRange.from),
        end: endOfDay(customDateRange.to),
      };
    }
    const days = parseInt(timeRange);
    return {
      start: startOfDay(subDays(new Date(), days - 1)),
      end: endOfDay(new Date()),
    };
  }, [timeRange, useCustomRange, customDateRange]);

  // Fetch activity logs
  const fetchActivityLogs = useCallback(async () => {
    try {
      setLogsLoading(true);
      const { start, end } = getDateRange;

      const data = await api.getActivityLogs();
      const filtered = Array.isArray(data) ? data.filter((log: ActivityLog) => {
        const logDate = new Date(log.created_at);
        return log.entity_type === 'task' &&
               ['completed', 'created'].includes(log.action) &&
               logDate >= start &&
               logDate <= end;
      }) : [];
      
      filtered.sort((a: ActivityLog, b: ActivityLog) => 
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
      
      setActivityLogs(filtered);
    } catch (error) {
      console.error('Error fetching activity logs:', error);
    } finally {
      setLogsLoading(false);
    }
  }, [getDateRange]);

  // Fetch expenses for cost analysis
  const fetchExpenses = useCallback(async () => {
    try {
      if (!selectedProjectId) return;
      
      const { data, error } = await supabase
        .from('expenses')
        .select('*')
        .eq('project_id', selectedProjectId);

      if (!error && data) {
        setExpenses(data);
      }
    } catch (error) {
      console.error('Error fetching expenses:', error);
    }
  }, [selectedProjectId]);

  useEffect(() => {
    fetchActivityLogs();
    fetchExpenses();
  }, [fetchActivityLogs, fetchExpenses]);

  // Task status distribution
  const statusData = useMemo(() => {
    const todo = projectTasks.filter((t) => t.status === 'todo').length;
    const inProgress = projectTasks.filter((t) => t.status === 'in-progress').length;
    const done = projectTasks.filter((t) => t.status === 'done').length;
    return [
      { name: 'To Do', value: todo, color: 'hsl(var(--muted-foreground))' },
      { name: 'In Progress', value: inProgress, color: 'hsl(var(--warning))' },
      { name: 'Done', value: done, color: 'hsl(var(--success))' },
    ];
  }, [projectTasks]);

  // Priority distribution
  const priorityData = useMemo(() => {
    const high = projectTasks.filter((t) => t.priority === 'high').length;
    const medium = projectTasks.filter((t) => t.priority === 'medium').length;
    const low = projectTasks.filter((t) => t.priority === 'low').length;
    return [
      { name: 'High', value: high, color: 'hsl(var(--destructive))' },
      { name: 'Medium', value: medium, color: 'hsl(var(--warning))' },
      { name: 'Low', value: low, color: 'hsl(var(--success))' },
    ];
  }, [projectTasks]);

  // Tasks completed over time
  const completionTrend = useMemo(() => {
    const { start, end } = getDateRange;
    const dateRange = eachDayOfInterval({ start, end });
    const taskIds = new Set(projectTasks.map(t => t.id));

    return dateRange.map((day) => {
      const completedOnDay = activityLogs.filter(
        (log) =>
          log.action === 'completed' &&
          log.entity_type === 'task' &&
          log.entity_id &&
          taskIds.has(log.entity_id) &&
          isSameDay(new Date(log.created_at), day)
      ).length;
      return {
        date: format(day, 'MMM d'),
        completed: completedOnDay,
      };
    });
  }, [projectTasks, activityLogs, getDateRange]);

  // Burndown chart data
  const burndownData = useMemo(() => {
    const { start, end } = getDateRange;
    const dateRange = eachDayOfInterval({ start, end });
    const totalTasks = projectTasks.length;
    const taskIds = new Set(projectTasks.map(t => t.id));

    let remaining = totalTasks;
    return dateRange.map((day) => {
      const completedOnDay = activityLogs.filter(
        (log) =>
          log.action === 'completed' &&
          log.entity_type === 'task' &&
          log.entity_id &&
          taskIds.has(log.entity_id) &&
          isSameDay(new Date(log.created_at), day)
      ).length;
      
      remaining -= completedOnDay;
      
      // Ideal burndown (linear)
      const daysElapsed = differenceInDays(day, start);
      const totalDays = differenceInDays(end, start) || 1;
      const idealRemaining = Math.max(0, totalTasks - (totalTasks * daysElapsed / totalDays));

      return {
        date: format(day, 'MMM d'),
        remaining: Math.max(0, remaining),
        ideal: Math.max(0, idealRemaining),
      };
    });
  }, [projectTasks, activityLogs, getDateRange]);

  // Velocity tracking (tasks completed per week)
  const velocityData = useMemo(() => {
    const { start, end } = getDateRange;
    const weeks: { week: string; completed: number }[] = [];
    const taskIds = new Set(projectTasks.map(t => t.id));
    
    let currentWeekStart = start;
    while (currentWeekStart <= end) {
      const weekEnd = addDays(currentWeekStart, 6);
      const weekCompleted = activityLogs.filter(
        (log) =>
          log.action === 'completed' &&
          log.entity_type === 'task' &&
          log.entity_id &&
          taskIds.has(log.entity_id) &&
          new Date(log.created_at) >= currentWeekStart &&
          new Date(log.created_at) <= weekEnd
      ).length;
      
      weeks.push({
        week: format(currentWeekStart, 'MMM d'),
        completed: weekCompleted,
      });
      
      currentWeekStart = addDays(weekEnd, 1);
    }
    
    return weeks;
  }, [projectTasks, activityLogs, getDateRange]);

  // Predictive analytics - estimated completion date
  const predictedCompletion = useMemo(() => {
    const completedTasks = projectTasks.filter(t => t.status === 'done').length;
    const totalTasks = projectTasks.length;
    const remainingTasks = totalTasks - completedTasks;
    
    if (remainingTasks === 0) return null;
    
    const { start, end } = getDateRange;
    const daysElapsed = differenceInDays(end, start) || 1;
    const tasksPerDay = completedTasks / daysElapsed;
    
    if (tasksPerDay <= 0) return null;
    
    const daysRemaining = Math.ceil(remainingTasks / tasksPerDay);
    const estimatedDate = addDays(new Date(), daysRemaining);
    
    return {
      estimatedDate,
      daysRemaining,
      tasksPerDay: tasksPerDay.toFixed(2),
      confidence: daysElapsed >= 7 ? 'high' : daysElapsed >= 3 ? 'medium' : 'low',
    };
  }, [projectTasks, getDateRange]);

  // Cost analysis (budget vs actual)
  const costAnalysis = useMemo(() => {
    if (!selectedProject) return null;
    
    const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const budgetAmount = (selectedProject as any).budget_amount || 0;
    const budgetCurrency = (selectedProject as any).budget_currency || 'USD';
    
    return {
      budget: budgetAmount,
      spent: totalSpent,
      remaining: budgetAmount - totalSpent,
      percentage: budgetAmount > 0 ? (totalSpent / budgetAmount) * 100 : 0,
      currency: budgetCurrency,
    };
  }, [selectedProject, expenses]);

  // Resource utilization
  const resourceUtilization = useMemo(() => {
    const userUtilization = users.map(user => {
      const userTasks = projectTasks.filter(t => t.assigneeId === user.id);
      const completed = userTasks.filter(t => t.status === 'done').length;
      const inProgress = userTasks.filter(t => t.status === 'in-progress').length;
      const total = userTasks.length;
      
      const estimatedHours = userTasks.reduce((sum, t) => sum + (t.estimatedHours || 0), 0);
      const actualHours = userTasks.reduce((sum, t) => sum + (t.actualHours || 0), 0);
      
      return {
        userId: user.id,
        name: user.name,
        totalTasks: total,
        completedTasks: completed,
        inProgressTasks: inProgress,
        utilization: total > 0 ? Math.round((completed / total) * 100) : 0,
        estimatedHours,
        actualHours,
        efficiency: estimatedHours > 0 ? Math.round((estimatedHours / actualHours) * 100) : 0,
      };
    }).filter(u => u.totalTasks > 0);
    
    return userUtilization;
  }, [projectTasks, users]);

  // Comparative analytics
  const comparisonData = useMemo(() => {
    if (comparisonType === 'projects' && selectedProjects.length > 0) {
      return selectedProjects.map(projectId => {
        const project = projects.find(p => p.id === projectId);
        const projectTasks = tasks.filter(t => t.projectId === projectId);
        const completed = projectTasks.filter(t => t.status === 'done').length;
        const total = projectTasks.length;
        
        return {
          name: project?.name || 'Unknown',
          completed,
          total,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    } else if (comparisonType === 'teams' && selectedTeams.length > 0) {
      return selectedTeams.map(userId => {
        const user = users.find(u => u.id === userId);
        const userTasks = projectTasks.filter(t => t.assigneeId === userId);
        const completed = userTasks.filter(t => t.status === 'done').length;
        const total = userTasks.length;
        
        return {
          name: user?.name || 'Unknown',
          completed,
          total,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
    }
    return [];
  }, [comparisonType, selectedProjects, selectedTeams, projects, tasks, projectTasks, users]);

  // Time tracking analytics
  const timeTrackingData = useMemo(() => {
    const tasksWithTime = projectTasks.filter(
      (t) => t.estimatedHours !== null || t.actualHours !== null
    );

    const totalEstimated = tasksWithTime.reduce(
      (sum, t) => sum + (t.estimatedHours || 0),
      0
    );
    const totalActual = tasksWithTime.reduce(
      (sum, t) => sum + (t.actualHours || 0),
      0
    );

    const completedTasksWithTime = tasksWithTime.filter((t) => t.status === 'done');
    const completedEstimated = completedTasksWithTime.reduce(
      (sum, t) => sum + (t.estimatedHours || 0),
      0
    );
    const completedActual = completedTasksWithTime.reduce(
      (sum, t) => sum + (t.actualHours || 0),
      0
    );

    return {
      totalEstimated,
      totalActual,
      completedEstimated,
      completedActual,
      efficiency: completedEstimated > 0 
        ? Math.round((completedEstimated / completedActual) * 100) 
        : 0,
      tasksWithTime: tasksWithTime.length,
    };
  }, [projectTasks]);

  // Team performance
  const teamPerformance = useMemo(() => {
    return users
      .map((user) => {
        const userTasks = projectTasks.filter((t) => t.assigneeId === user.id);
        const completed = userTasks.filter((t) => t.status === 'done').length;
        const total = userTasks.length;
        return {
          name: user.name.split(' ')[0],
          completed,
          inProgress: userTasks.filter((t) => t.status === 'in-progress').length,
          todo: userTasks.filter((t) => t.status === 'todo').length,
          total,
          completionRate: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      })
      .filter((user) => user.total > 0)
      .sort((a, b) => b.total - a.total);
  }, [projectTasks, users]);

  // Milestone completion tracking
  const milestoneStats = useMemo(() => {
    const projectMilestones = selectedProjectId
      ? milestones.filter((m) => m.projectId === selectedProjectId)
      : milestones;

    const completedMilestones = projectMilestones.filter(
      (m) => {
        const milestoneTasks = projectTasks.filter((t) => t.milestoneId === m.id);
        return milestoneTasks.length > 0 && milestoneTasks.every((t) => t.status === 'done');
      }
    ).length;

    return {
      total: projectMilestones.length,
      completed: completedMilestones,
      completionRate: projectMilestones.length > 0
        ? Math.round((completedMilestones / projectMilestones.length) * 100)
        : 0,
    };
  }, [milestones, projectTasks, selectedProjectId]);

  // Export to CSV
  const exportToCSV = () => {
    const escapeCSV = (value: any): string => {
      if (value === null || value === undefined) return '';
      const str = String(value);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Task',
      'Description',
      'Status',
      'Priority',
      'Assignee',
      'Milestone',
      'Deadline',
      'Estimated Hours',
      'Actual Hours',
      'Created',
      'Updated',
    ];

    const rows = projectTasks.map((task) => {
      const assignee = users.find((u) => u.id === task.assigneeId);
      const milestone = milestones.find((m) => m.id === task.milestoneId);
      return [
        escapeCSV(task.title),
        escapeCSV(task.description),
        escapeCSV(task.status),
        escapeCSV(task.priority),
        escapeCSV(assignee?.name || 'Unassigned'),
        escapeCSV(milestone?.title || 'No Milestone'),
        escapeCSV(format(new Date(task.deadline), 'yyyy-MM-dd')),
        escapeCSV(task.estimatedHours ?? ''),
        escapeCSV(task.actualHours ?? ''),
        escapeCSV(format(new Date(task.createdAt), 'yyyy-MM-dd')),
        escapeCSV(format(new Date(task.updatedAt), 'yyyy-MM-dd')),
      ];
    });

    const csv = [headers, ...rows].map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasks-${selectedProject?.name || 'all'}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const completionRate = projectTasks.length > 0
    ? Math.round((projectTasks.filter((t) => t.status === 'done').length / projectTasks.length) * 100)
    : 0;

  const overdueCount = projectTasks.filter(
    (t) => t.status !== 'done' && new Date(t.deadline) < new Date()
  ).length;

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  const isLoading = appLoading || logsLoading;

  // Loading state
  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full min-h-[400px]">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-muted-foreground">Loading analytics...</p>
        </div>
      </div>
    );
  }

  // Empty state
  if (projectTasks.length === 0) {
    return (
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="p-4 sm:p-6 space-y-4 sm:space-y-6"
      >
        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />
              Analytics
            </h1>
          </div>
        </motion.div>
        <motion.div
          variants={itemVariants}
          className="flex items-center justify-center h-[400px]"
        >
          <div className="text-center">
            <BarChart3 className="w-16 h-16 text-muted-foreground mx-auto mb-4 opacity-50" />
            <p className="text-lg font-semibold text-foreground mb-2">No Data Available</p>
            <p className="text-sm text-muted-foreground">
              {selectedProject
                ? 'This project has no tasks yet. Create tasks to see analytics.'
                : 'No tasks found. Create tasks in your projects to see analytics.'}
            </p>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <BarChart3 className="w-5 h-5 sm:w-6 sm:h-6" />
            Analytics
          </h1>
        </div>
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <Select 
            value={selectedProjectId || "all"} 
            onValueChange={(value) => setSelectedProjectId(value === "all" ? null : value)}
          >
            <SelectTrigger className="w-[140px] sm:w-[180px] text-sm">
              <SelectValue placeholder="Select project" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Projects</SelectItem>
              {projects.map((project) => (
                <SelectItem key={project.id} value={project.id}>
                  {project.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          
          {/* Custom Date Range */}
          <Popover>
            <PopoverTrigger asChild>
              <Button variant={useCustomRange ? "default" : "outline"} size="sm" className="text-xs sm:text-sm">
                <CalendarIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                {useCustomRange && customDateRange.from && customDateRange.to
                  ? `${format(customDateRange.from, 'MMM d')} - ${format(customDateRange.to, 'MMM d')}`
                  : 'Custom Range'}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <div className="p-4 space-y-4">
                <div className="space-y-2">
                  <Label>Date Range</Label>
                  <Calendar
                    mode="range"
                    selected={{ from: customDateRange.from, to: customDateRange.to }}
                    onSelect={(range) => {
                      setCustomDateRange({ from: range?.from, to: range?.to });
                      if (range?.from && range?.to) {
                        setUseCustomRange(true);
                      }
                    }}
                    numberOfMonths={2}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="use-custom"
                    checked={useCustomRange}
                    onCheckedChange={(checked) => {
                      setUseCustomRange(checked as boolean);
                      if (!checked) {
                        setCustomDateRange({ from: undefined, to: undefined });
                      }
                    }}
                  />
                  <Label htmlFor="use-custom" className="text-sm">Use custom range</Label>
                </div>
              </div>
            </PopoverContent>
          </Popover>

          {!useCustomRange && (
            <Select value={timeRange} onValueChange={setTimeRange}>
              <SelectTrigger className="w-[120px] sm:w-[140px] text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7">Last 7 days</SelectItem>
                <SelectItem value="14">Last 14 days</SelectItem>
                <SelectItem value="30">Last 30 days</SelectItem>
                <SelectItem value="90">Last 90 days</SelectItem>
              </SelectContent>
            </Select>
          )}

          <Dialog open={showReportBuilder} onOpenChange={setShowReportBuilder}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="text-xs sm:text-sm">
                <FileText className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
                <span className="hidden xs:inline">Report Builder</span>
                <span className="xs:hidden">Report</span>
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Custom Report Builder</DialogTitle>
                <DialogDescription>
                  Configure your custom analytics report
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Report Sections</Label>
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-charts"
                        checked={reportConfig.includeCharts}
                        onCheckedChange={(checked) =>
                          setReportConfig({ ...reportConfig, includeCharts: checked as boolean })
                        }
                      />
                      <Label htmlFor="include-charts">Include Charts</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-metrics"
                        checked={reportConfig.includeMetrics}
                        onCheckedChange={(checked) =>
                          setReportConfig({ ...reportConfig, includeMetrics: checked as boolean })
                        }
                      />
                      <Label htmlFor="include-metrics">Include Metrics</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-predictions"
                        checked={reportConfig.includePredictions}
                        onCheckedChange={(checked) =>
                          setReportConfig({ ...reportConfig, includePredictions: checked as boolean })
                        }
                      />
                      <Label htmlFor="include-predictions">Include Predictions</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <Checkbox
                        id="include-costs"
                        checked={reportConfig.includeCosts}
                        onCheckedChange={(checked) =>
                          setReportConfig({ ...reportConfig, includeCosts: checked as boolean })
                        }
                      />
                      <Label htmlFor="include-costs">Include Cost Analysis</Label>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setShowReportBuilder(false)}>
                    Cancel
                  </Button>
                  <Button onClick={exportToCSV}>
                    <Download className="w-4 h-4 mr-2" />
                    Export Report
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>

          <Button variant="outline" size="sm" className="text-xs sm:text-sm" onClick={exportToCSV}>
            <Download className="w-3.5 h-3.5 sm:w-4 sm:h-4 mr-1.5 sm:mr-2" />
            <span className="hidden xs:inline">Export CSV</span>
            <span className="xs:hidden">Export</span>
          </Button>
        </div>
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardContent className="p-3 sm:pt-4 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground truncate">Completion</p>
                <p className="text-lg sm:text-2xl font-bold">{completionRate}%</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:pt-4 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-warning/10 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground truncate">In Progress</p>
                <p className="text-lg sm:text-2xl font-bold">
                  {projectTasks.filter((t) => t.status === 'in-progress').length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:pt-4 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
                <AlertCircle className="w-4 h-4 sm:w-5 sm:h-5 text-destructive" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground truncate">Overdue</p>
                <p className="text-lg sm:text-2xl font-bold">{overdueCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-3 sm:pt-4 sm:p-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                <Target className="w-4 h-4 sm:w-5 sm:h-5 text-success" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm text-muted-foreground truncate">Milestones</p>
                <p className="text-lg sm:text-2xl font-bold">
                  {milestoneStats.completed}/{milestoneStats.total}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {/* Predictive Analytics Card */}
      {predictedCompletion && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
              <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                <Rocket className="w-4 h-4" />
                Predictive Analytics
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 sm:p-6 pt-0">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">Estimated Completion Date</p>
                  <p className="text-2xl font-bold">
                    {format(predictedCompletion.estimatedDate, 'MMM d, yyyy')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    {predictedCompletion.daysRemaining} days remaining
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Velocity</p>
                    <p className="text-lg font-semibold">{predictedCompletion.tasksPerDay} tasks/day</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground mb-1">Confidence</p>
                    <p className="text-lg font-semibold capitalize">{predictedCompletion.confidence}</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Tabs for different analytics views */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid w-full grid-cols-2 lg:grid-cols-5">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="burndown">Burndown</TabsTrigger>
          <TabsTrigger value="velocity">Velocity</TabsTrigger>
          <TabsTrigger value="comparison">Comparison</TabsTrigger>
          <TabsTrigger value="resources">Resources</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            {/* Completion Trend */}
            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                  <CardTitle className="text-sm sm:text-base">Tasks Completed Over Time</CardTitle>
                </CardHeader>
                <CardContent className="p-2 sm:p-6 pt-0">
                  <ResponsiveContainer width="100%" height={200} className="sm:!h-[250px]">
                    <AreaChart data={completionTrend} margin={{ top: 5, right: 5, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis 
                        dataKey="date" 
                        tick={{ fontSize: 10 }} 
                        stroke="hsl(var(--muted-foreground))" 
                        tickMargin={8}
                        interval="preserveStartEnd"
                      />
                      <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" width={30} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="completed"
                        stroke="hsl(var(--primary))"
                        fill="hsl(var(--primary) / 0.2)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>

            {/* Status Distribution */}
            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                  <CardTitle className="text-sm sm:text-base">Status Distribution</CardTitle>
                </CardHeader>
                <CardContent className="p-2 sm:p-6 pt-0">
                  <ResponsiveContainer width="100%" height={200} className="sm:!h-[250px]">
                    <PieChart>
                      <Pie
                        data={statusData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={5}
                        dataKey="value"
                        className="sm:[&>path]:!r-[80] sm:[&]:!innerRadius-[60]"
                      >
                        {statusData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>

            {/* Priority Distribution */}
            <motion.div variants={itemVariants}>
              <Card>
                <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                  <CardTitle className="text-sm sm:text-base">Priority Distribution</CardTitle>
                </CardHeader>
                <CardContent className="p-2 sm:p-6 pt-0">
                  <ResponsiveContainer width="100%" height={200} className="sm:!h-[250px]">
                    <PieChart>
                      <Pie
                        data={priorityData}
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={60}
                        paddingAngle={5}
                        dataKey="value"
                        className="sm:[&>path]:!r-[80] sm:[&]:!innerRadius-[60]"
                      >
                        {priorityData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'hsl(var(--card))',
                          border: '1px solid hsl(var(--border))',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                    </PieChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            </motion.div>

            {/* Cost Analysis */}
            {costAnalysis && (
              <motion.div variants={itemVariants}>
                <Card>
                  <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                    <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                      <DollarSign className="w-4 h-4" />
                      Cost Analysis
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-2 sm:p-6 pt-0">
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Budget</p>
                          <p className="text-lg font-bold">
                            {costAnalysis.currency === 'USD' ? '$' : costAnalysis.currency === 'EUR' ? '€' : costAnalysis.currency === 'GBP' ? '£' : ''}
                            {costAnalysis.budget.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Spent</p>
                          <p className="text-lg font-bold text-destructive">
                            {costAnalysis.currency === 'USD' ? '$' : costAnalysis.currency === 'EUR' ? '€' : costAnalysis.currency === 'GBP' ? '£' : ''}
                            {costAnalysis.spent.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </p>
                        </div>
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground mb-1">Budget Utilization</p>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                            <div
                              className={`h-full transition-all ${
                                costAnalysis.percentage > 90 ? 'bg-destructive' :
                                costAnalysis.percentage > 75 ? 'bg-warning' : 'bg-primary'
                              }`}
                              style={{ width: `${Math.min(costAnalysis.percentage, 100)}%` }}
                            />
                          </div>
                          <span className="text-sm font-semibold">{costAnalysis.percentage.toFixed(1)}%</span>
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">
                          Remaining: {costAnalysis.currency === 'USD' ? '$' : costAnalysis.currency === 'EUR' ? '€' : costAnalysis.currency === 'GBP' ? '£' : ''}
                          {costAnalysis.remaining.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Time Tracking */}
            {timeTrackingData.tasksWithTime > 0 && (
              <motion.div variants={itemVariants}>
                <Card>
                  <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                    <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                      <Timer className="w-4 h-4" />
                      Time Tracking
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-2 sm:p-6 pt-0">
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Estimated</p>
                          <p className="text-lg font-bold">{timeTrackingData.totalEstimated.toFixed(1)}h</p>
                        </div>
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Actual</p>
                          <p className="text-lg font-bold">{timeTrackingData.totalActual.toFixed(1)}h</p>
                        </div>
                      </div>
                      {timeTrackingData.completedEstimated > 0 && (
                        <div>
                          <p className="text-xs text-muted-foreground mb-1">Efficiency (Completed Tasks)</p>
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all"
                                style={{ width: `${Math.min(timeTrackingData.efficiency, 100)}%` }}
                              />
                            </div>
                            <span className="text-sm font-semibold">{timeTrackingData.efficiency}%</span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            {timeTrackingData.completedEstimated.toFixed(1)}h est. / {timeTrackingData.completedActual.toFixed(1)}h actual
                          </p>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Team Performance */}
            {teamPerformance.length > 0 && (
              <motion.div variants={itemVariants} className="lg:col-span-2">
                <Card>
                  <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                    <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                      <Users className="w-4 h-4" />
                      Team Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-2 sm:p-6 pt-0">
                    <ResponsiveContainer width="100%" height={250} className="sm:!h-[300px]">
                      <BarChart data={teamPerformance} layout="vertical" margin={{ top: 5, right: 5, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis type="number" tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <YAxis 
                          dataKey="name" 
                          type="category" 
                          width={50} 
                          tick={{ fontSize: 10 }} 
                          stroke="hsl(var(--muted-foreground))" 
                        />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="completed" stackId="a" fill="hsl(var(--success))" name="Completed" />
                        <Bar dataKey="inProgress" stackId="a" fill="hsl(var(--warning))" name="In Progress" />
                        <Bar dataKey="todo" stackId="a" fill="hsl(var(--muted-foreground))" name="To Do" />
                      </BarChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>
              </motion.div>
            )}

            {/* Milestone Progress */}
            {milestoneStats.total > 0 && (
              <motion.div variants={itemVariants} className="lg:col-span-2">
                <Card>
                  <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                    <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                      <Target className="w-4 h-4" />
                      Milestone Progress
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="p-2 sm:p-6 pt-0">
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-muted-foreground">
                          {milestoneStats.completed} of {milestoneStats.total} milestones completed
                        </span>
                        <span className="text-lg font-bold">{milestoneStats.completionRate}%</span>
                      </div>
                      <div className="h-3 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-success transition-all"
                          style={{ width: `${milestoneStats.completionRate}%` }}
                        />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            )}
          </div>
        </TabsContent>

        <TabsContent value="burndown" className="space-y-4 sm:space-y-6">
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-sm sm:text-base">Burndown Chart</CardTitle>
              </CardHeader>
              <CardContent className="p-2 sm:p-6 pt-0">
                <ResponsiveContainer width="100%" height={300} className="sm:!h-[400px]">
                  <ComposedChart data={burndownData} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="date" 
                      tick={{ fontSize: 10 }} 
                      stroke="hsl(var(--muted-foreground))" 
                      tickMargin={8}
                      interval="preserveStartEnd"
                    />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '12px' }} />
                    <Area
                      type="monotone"
                      dataKey="ideal"
                      stroke="hsl(var(--muted-foreground))"
                      fill="hsl(var(--muted-foreground) / 0.1)"
                      strokeDasharray="5 5"
                      name="Ideal"
                    />
                    <Line
                      type="monotone"
                      dataKey="remaining"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      name="Actual"
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="velocity" className="space-y-4 sm:space-y-6">
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-sm sm:text-base">Velocity Tracking</CardTitle>
              </CardHeader>
              <CardContent className="p-2 sm:p-6 pt-0">
                <ResponsiveContainer width="100%" height={300} className="sm:!h-[400px]">
                  <BarChart data={velocityData} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                    <XAxis 
                      dataKey="week" 
                      tick={{ fontSize: 10 }} 
                      stroke="hsl(var(--muted-foreground))" 
                      tickMargin={8}
                    />
                    <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: 'hsl(var(--card))',
                        border: '1px solid hsl(var(--border))',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="completed" fill="hsl(var(--primary))" name="Tasks Completed" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="comparison" className="space-y-4 sm:space-y-6">
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                  <GitCompare className="w-4 h-4" />
                  Comparative Analytics
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2 sm:p-6 pt-0 space-y-4">
                <div className="flex items-center gap-4">
                  <Select value={comparisonType} onValueChange={(value) => setComparisonType(value as ComparisonType)}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="projects">Projects</SelectItem>
                      <SelectItem value="teams">Teams</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {comparisonType === 'projects' && (
                  <div className="space-y-2">
                    <Label>Select Projects to Compare</Label>
                    <div className="flex flex-wrap gap-2">
                      {projects.map(project => (
                        <Button
                          key={project.id}
                          variant={selectedProjects.includes(project.id) ? "default" : "outline"}
                          size="sm"
                          onClick={() => {
                            if (selectedProjects.includes(project.id)) {
                              setSelectedProjects(selectedProjects.filter(id => id !== project.id));
                            } else {
                              setSelectedProjects([...selectedProjects, project.id]);
                            }
                          }}
                        >
                          {project.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {comparisonType === 'teams' && (
                  <div className="space-y-2">
                    <Label>Select Teams to Compare</Label>
                    <div className="flex flex-wrap gap-2">
                      {users.map(user => (
                        <Button
                          key={user.id}
                          variant={selectedTeams.includes(user.id) ? "default" : "outline"}
                          size="sm"
                          onClick={() => {
                            if (selectedTeams.includes(user.id)) {
                              setSelectedTeams(selectedTeams.filter(id => id !== user.id));
                            } else {
                              setSelectedTeams([...selectedTeams, user.id]);
                            }
                          }}
                        >
                          {user.name}
                        </Button>
                      ))}
                    </div>
                  </div>
                )}

                {comparisonData.length > 0 && (
                  <div className="mt-4">
                    <ResponsiveContainer width="100%" height={300} className="sm:!h-[400px]">
                      <BarChart data={comparisonData} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="name" 
                          tick={{ fontSize: 10 }} 
                          stroke="hsl(var(--muted-foreground))" 
                          angle={-45}
                          textAnchor="end"
                          height={80}
                        />
                        <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="completed" fill="hsl(var(--success))" name="Completed" />
                        <Bar dataKey="total" fill="hsl(var(--muted-foreground))" name="Total" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>

        <TabsContent value="resources" className="space-y-4 sm:space-y-6">
          <motion.div variants={itemVariants}>
            <Card>
              <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-4">
                <CardTitle className="text-sm sm:text-base flex items-center gap-2">
                  <Activity className="w-4 h-4" />
                  Resource Utilization
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2 sm:p-6 pt-0">
                {resourceUtilization.length > 0 ? (
                  <div className="space-y-4">
                    <ResponsiveContainer width="100%" height={300} className="sm:!h-[400px]">
                      <BarChart data={resourceUtilization} margin={{ top: 5, right: 5, left: 5, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                        <XAxis 
                          dataKey="name" 
                          tick={{ fontSize: 10 }} 
                          stroke="hsl(var(--muted-foreground))" 
                          angle={-45}
                          textAnchor="end"
                          height={80}
                        />
                        <YAxis tick={{ fontSize: 10 }} stroke="hsl(var(--muted-foreground))" />
                        <Tooltip
                          contentStyle={{
                            backgroundColor: 'hsl(var(--card))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '8px',
                            fontSize: '12px',
                          }}
                        />
                        <Legend wrapperStyle={{ fontSize: '12px' }} />
                        <Bar dataKey="utilization" fill="hsl(var(--primary))" name="Utilization %" />
                        <Bar dataKey="efficiency" fill="hsl(var(--success))" name="Efficiency %" />
                      </BarChart>
                    </ResponsiveContainer>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {resourceUtilization.map(resource => (
                        <Card key={resource.userId}>
                          <CardContent className="p-4">
                            <div className="space-y-2">
                              <h3 className="font-semibold">{resource.name}</h3>
                              <div className="grid grid-cols-2 gap-2 text-sm">
                                <div>
                                  <p className="text-muted-foreground">Tasks</p>
                                  <p className="font-bold">{resource.totalTasks}</p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Utilization</p>
                                  <p className="font-bold">{resource.utilization}%</p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Est. Hours</p>
                                  <p className="font-bold">{resource.estimatedHours.toFixed(1)}h</p>
                                </div>
                                <div>
                                  <p className="text-muted-foreground">Actual Hours</p>
                                  <p className="font-bold">{resource.actualHours.toFixed(1)}h</p>
                                </div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No resource utilization data available</p>
                  </div>
                )}
              </CardContent>
            </Card>
          </motion.div>
        </TabsContent>
      </Tabs>
    </motion.div>
  );
}
