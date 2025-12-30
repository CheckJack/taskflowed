import { useMemo } from 'react';
import { Task, Milestone } from '@/context/AppContext';
import { formatDeadline } from '@/lib/dateUtils';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Calendar, Target } from 'lucide-react';

interface TimelineViewProps {
  tasks: Task[];
  milestones: Milestone[];
}

export function TimelineView({ tasks, milestones }: TimelineViewProps) {
  const timelineItems = useMemo(() => {
    const items: Array<{
      type: 'task' | 'milestone';
      id: string;
      title: string;
      date: Date;
      status?: string;
      priority?: string;
    }> = [];

    tasks.forEach(task => {
      items.push({
        type: 'task',
        id: task.id,
        title: task.title,
        date: task.deadline,
        status: task.status,
        priority: task.priority,
      });
    });

    milestones.forEach(milestone => {
      items.push({
        type: 'milestone',
        id: milestone.id,
        title: milestone.title,
        date: milestone.deadline,
      });
    });

    return items.sort((a, b) => a.date.getTime() - b.date.getTime());
  }, [tasks, milestones]);

  const groupedByDate = useMemo(() => {
    const groups: Record<string, typeof timelineItems> = {};
    timelineItems.forEach(item => {
      const dateKey = item.date.toLocaleDateString();
      if (!groups[dateKey]) {
        groups[dateKey] = [];
      }
      groups[dateKey].push(item);
    });
    return groups;
  }, [timelineItems]);

  if (timelineItems.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 text-muted-foreground">
        No items to display
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {Object.entries(groupedByDate).map(([dateKey, items]) => (
        <div key={dateKey} className="relative">
          {/* Date header */}
          <div className="sticky top-0 bg-background z-10 pb-2 mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-primary" />
              <h3 className="text-lg font-semibold">{dateKey}</h3>
            </div>
          </div>

          {/* Timeline items */}
          <div className="space-y-3 pl-8 border-l-2 border-primary/20">
            {items.map((item, index) => (
              <div
                key={`${item.id}-${index}`}
                className={cn(
                  'relative -left-8 flex items-start gap-3 p-3 rounded-lg bg-card border border-border hover:border-primary/30 transition-colors',
                  item.type === 'milestone' && 'bg-primary/5 border-primary/30'
                )}
              >
                <div className={cn(
                  'w-4 h-4 rounded-full shrink-0 mt-1',
                  item.type === 'milestone' ? 'bg-primary' : 'bg-secondary',
                  item.type === 'task' && item.status === 'done' && 'bg-success',
                  item.type === 'task' && item.status === 'in-progress' && 'bg-warning'
                )} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    {item.type === 'milestone' ? (
                      <Target className="w-4 h-4 text-primary" />
                    ) : (
                      <Calendar className="w-4 h-4 text-muted-foreground" />
                    )}
                    <h4 className="font-medium">{item.title}</h4>
                    {item.type === 'task' && item.status && (
                      <Badge variant={item.status === 'done' ? 'done' : 'secondary'}>
                        {item.status}
                      </Badge>
                    )}
                    {item.type === 'task' && item.priority && (
                      <Badge variant={item.priority === 'high' ? 'high' : 'secondary'}>
                        {item.priority}
                      </Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {formatDeadline(item.date)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

