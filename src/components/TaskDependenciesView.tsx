import { useState, useEffect } from 'react';
import { useApp, Task } from '@/context/AppContext';
import { api } from '@/lib/api';
import { TaskDependency } from '@/lib/types';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, X, Link2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface TaskDependenciesViewProps {
  task: Task;
  tasks: Task[];
}

export function TaskDependenciesView({ task, tasks }: TaskDependenciesViewProps) {
  const [dependencies, setDependencies] = useState<TaskDependency[]>([]);
  const [dependentTasks, setDependentTasks] = useState<TaskDependency[]>([]);
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string>('');
  const [dependencyType, setDependencyType] = useState<'blocks' | 'precedes' | 'related'>('blocks');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadDependencies();
  }, [task.id]);

  const loadDependencies = async () => {
    try {
      const [deps, depsOn] = await Promise.all([
        api.getTaskDependencies(task.id),
        api.getDependentTasks(task.id),
      ]);
      setDependencies(deps);
      setDependentTasks(depsOn);
    } catch (error) {
      console.error('Failed to load dependencies:', error);
    }
  };

  const handleAddDependency = async () => {
    if (!selectedTaskId) return;

    setLoading(true);
    try {
      await api.createTaskDependency({
        task_id: task.id,
        depends_on_task_id: selectedTaskId,
        dependency_type: dependencyType,
      });
      await loadDependencies();
      setShowAddDialog(false);
      setSelectedTaskId('');
    } catch (error: any) {
      alert(error.message || 'Failed to create dependency');
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveDependency = async (dependencyId: string) => {
    try {
      await api.deleteTaskDependency(dependencyId);
      await loadDependencies();
    } catch (error: any) {
      alert(error.message || 'Failed to remove dependency');
    }
  };

  const availableTasks = tasks.filter(t => 
    t.id !== task.id && 
    !dependencies.some(d => d.dependsOnTaskId === t.id)
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold flex items-center gap-2">
          <Link2 className="w-5 h-5" />
          Dependencies
        </h3>
        <Button size="sm" onClick={() => setShowAddDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Add Dependency
        </Button>
      </div>

      {/* Tasks this task depends on */}
      {dependencies.length > 0 && (
        <div>
          <h4 className="text-sm font-medium mb-2">Depends On</h4>
          <div className="space-y-2">
            {dependencies.map(dep => {
              const depTask = tasks.find(t => t.id === dep.dependsOnTaskId);
              if (!depTask) return null;
              return (
                <div
                  key={dep.id}
                  className="flex items-center justify-between p-2 bg-secondary rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{dep.dependencyType}</Badge>
                    <span className="font-medium">{depTask.title}</span>
                    <Badge variant={depTask.status === 'done' ? 'done' : 'secondary'}>
                      {depTask.status}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleRemoveDependency(dep.id)}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tasks that depend on this task */}
      {dependentTasks.length > 0 && (
        <div>
          <h4 className="text-sm font-medium mb-2">Required By</h4>
          <div className="space-y-2">
            {dependentTasks.map(dep => {
              const depTask = tasks.find(t => t.id === dep.taskId);
              if (!depTask) return null;
              return (
                <div
                  key={dep.id}
                  className="flex items-center justify-between p-2 bg-secondary rounded-lg"
                >
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{dep.dependencyType}</Badge>
                    <span className="font-medium">{depTask.title}</span>
                    <Badge variant={depTask.status === 'done' ? 'done' : 'secondary'}>
                      {depTask.status}
                    </Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {dependencies.length === 0 && dependentTasks.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No dependencies yet
        </p>
      )}

      {/* Add Dependency Dialog */}
      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Dependency</DialogTitle>
            <DialogDescription>
              Select a task that this task depends on
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <Select value={selectedTaskId} onValueChange={setSelectedTaskId}>
              <SelectTrigger>
                <SelectValue placeholder="Select task" />
              </SelectTrigger>
              <SelectContent>
                {availableTasks.map(t => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={dependencyType} onValueChange={(v) => setDependencyType(v as any)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="blocks">Blocks</SelectItem>
                <SelectItem value="precedes">Precedes</SelectItem>
                <SelectItem value="related">Related</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddDependency} disabled={loading || !selectedTaskId}>
              Add
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

