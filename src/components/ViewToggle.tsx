import { Button } from '@/components/ui/button';
import { LayoutList, LayoutGrid, Columns3, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';

export type ViewMode = 'list' | 'grid' | 'kanban' | 'calendar';

interface ViewToggleProps {
  view: ViewMode;
  onViewChange: (view: ViewMode) => void;
}

export function ViewToggle({ view, onViewChange }: ViewToggleProps) {
  const views = [
    { id: 'list' as ViewMode, icon: LayoutList, label: 'List' },
    { id: 'grid' as ViewMode, icon: LayoutGrid, label: 'Grid' },
    { id: 'kanban' as ViewMode, icon: Columns3, label: 'Kanban' },
    { id: 'calendar' as ViewMode, icon: Calendar, label: 'Calendar' },
  ];

  return (
    <div className="flex items-center bg-secondary rounded-lg p-1">
      {views.map(({ id, icon: Icon, label }) => (
        <Button
          key={id}
          variant="ghost"
          size="sm"
          onClick={() => onViewChange(id)}
          className={cn(
            'h-7 px-2.5 gap-1.5',
            view === id
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          )}
        >
          <Icon className="w-4 h-4" />
          <span className="hidden sm:inline text-xs">{label}</span>
        </Button>
      ))}
    </div>
  );
}
