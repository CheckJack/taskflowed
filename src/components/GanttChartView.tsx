import { useMemo } from 'react';
import { Task } from '@/context/AppContext';
import { formatDeadline } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface GanttChartViewProps {
  tasks: Task[];
}

export function GanttChartView({ tasks }: GanttChartViewProps) {
  const { chartData, dateRange } = useMemo(() => {
    if (tasks.length === 0) {
      return { chartData: [], dateRange: { start: new Date(), end: new Date() } };
    }

    // Calculate date range
    const dates = tasks
      .flatMap(t => [
        t.startDate || t.createdAt,
        t.deadline,
      ])
      .filter(Boolean) as Date[];

    const start = new Date(Math.min(...dates.map(d => d.getTime())));
    const end = new Date(Math.max(...dates.map(d => d.getTime())));

    // Add padding
    start.setDate(start.getDate() - 7);
    end.setDate(end.getDate() + 7);

    // Calculate chart data
    const chartData = tasks.map(task => {
      const taskStart = task.startDate || task.createdAt;
      const taskEnd = task.deadline;
      const totalDays = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const taskStartOffset = Math.ceil((taskStart.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
      const taskDuration = Math.ceil((taskEnd.getTime() - taskStart.getTime()) / (1000 * 60 * 60 * 24));
      const widthPercent = (taskDuration / totalDays) * 100;
      const leftPercent = (taskStartOffset / totalDays) * 100;

      return {
        task,
        leftPercent,
        widthPercent,
        taskStart,
        taskEnd,
        taskDuration,
      };
    });

    return { chartData, dateRange: { start, end } };
  }, [tasks]);

  const days = useMemo(() => {
    const days: Date[] = [];
    const current = new Date(dateRange.start);
    while (current <= dateRange.end) {
      days.push(new Date(current));
      current.setDate(current.getDate() + 1);
    }
    return days;
  }, [dateRange]);

  if (tasks.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No tasks to display
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <div className="min-w-full">
          {/* Header with dates */}
          <div className="flex border-b border-border sticky top-0 bg-background z-10">
            <div className="w-64 shrink-0 border-r border-border p-2 font-medium">
              Task
            </div>
            <div className="flex-1 flex">
              {days.map((day, index) => (
                <div
                  key={index}
                  className={cn(
                    'w-16 shrink-0 border-r border-border p-1 text-xs text-center',
                    day.getDay() === 0 || day.getDay() === 6 && 'bg-secondary/50'
                  )}
                >
                  <div>{day.getDate()}</div>
                  <div className="text-muted-foreground">
                    {day.toLocaleDateString('en-US', { weekday: 'short' })}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Task rows */}
          <div className="space-y-1">
            {chartData.map(({ task, leftPercent, widthPercent }) => (
              <div key={task.id} className="flex border-b border-border hover:bg-secondary/30">
                <div className="w-64 shrink-0 border-r border-border p-2 flex items-center gap-2">
                  <Badge variant={task.status === 'done' ? 'done' : 'secondary'}>
                    {task.status}
                  </Badge>
                  <span className="font-medium truncate">{task.title}</span>
                </div>
                <div className="flex-1 relative h-10">
                  <div
                    className={cn(
                      'absolute h-8 rounded top-1 flex items-center justify-center text-xs font-medium text-white',
                      task.status === 'done' && 'bg-success',
                      task.status === 'in-progress' && 'bg-warning',
                      task.status === 'todo' && 'bg-primary'
                    )}
                    style={{
                      left: `${leftPercent}%`,
                      width: `${Math.max(widthPercent, 2)}%`,
                    }}
                  >
                    {widthPercent > 5 && task.title}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

