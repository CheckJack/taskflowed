import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Task } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Clock, Plus, Trash2, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

interface TimeLog {
  id: string;
  task_id: string;
  user_id: string;
  hours: number;
  description: string | null;
  logged_at: string;
  created_at: string;
}

interface TimeTrackingDialogProps {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onTimeUpdated?: () => void;
}

export function TimeTrackingDialog({ task, open, onOpenChange, onTimeUpdated }: TimeTrackingDialogProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [timeLogs, setTimeLogs] = useState<TimeLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [hours, setHours] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (open) {
      fetchTimeLogs();
    }
  }, [open, task.id]);

  const fetchTimeLogs = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('time_logs')
        .select('*')
        .eq('task_id', task.id)
        .order('logged_at', { ascending: false });

      if (error) throw error;
      setTimeLogs(data || []);
    } catch (error) {
      console.error('Error fetching time logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAddTimeLog = async () => {
    if (!user || !hours) return;

    setSubmitting(true);
    try {
      const { error } = await supabase.from('time_logs').insert({
        task_id: task.id,
        user_id: user.id,
        hours: parseFloat(hours),
        description: description || null,
      });

      if (error) throw error;

      // Update task actual_hours
      const totalHours = timeLogs.reduce((sum, log) => sum + log.hours, 0) + parseFloat(hours);
      await supabase.from('tasks').update({ actual_hours: totalHours }).eq('id', task.id);

      toast({ title: 'Success', description: 'Time logged successfully' });
      setHours('');
      setDescription('');
      fetchTimeLogs();
      onTimeUpdated?.();
    } catch (error) {
      console.error('Error adding time log:', error);
      toast({ title: 'Error', description: 'Failed to log time', variant: 'destructive' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTimeLog = async (logId: string) => {
    if (!user) return;

    try {
      const logToDelete = timeLogs.find((l) => l.id === logId);
      const { error } = await supabase.from('time_logs').delete().eq('id', logId);

      if (error) throw error;

      // Update task actual_hours
      const totalHours = timeLogs
        .filter((l) => l.id !== logId)
        .reduce((sum, log) => sum + log.hours, 0);
      await supabase.from('tasks').update({ actual_hours: totalHours }).eq('id', task.id);

      toast({ title: 'Success', description: 'Time log deleted' });
      fetchTimeLogs();
      onTimeUpdated?.();
    } catch (error) {
      console.error('Error deleting time log:', error);
      toast({ title: 'Error', description: 'Failed to delete time log', variant: 'destructive' });
    }
  };

  const totalLogged = timeLogs.reduce((sum, log) => sum + log.hours, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5" />
            Time Tracking - {task.title}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Summary */}
          <div className="grid grid-cols-2 gap-4 p-4 bg-secondary/50 rounded-lg">
            <div>
              <p className="text-xs text-muted-foreground">Estimated</p>
              <p className="text-lg font-semibold">{(task as any).estimatedHours || '-'} hrs</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Logged</p>
              <p className="text-lg font-semibold">{totalLogged.toFixed(1)} hrs</p>
            </div>
          </div>

          {/* Add Time Form */}
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                type="number"
                step="0.25"
                min="0"
                placeholder="Hours"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-24"
              />
              <Textarea
                placeholder="What did you work on?"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="flex-1 min-h-[40px] resize-none"
                rows={1}
              />
              <Button onClick={handleAddTimeLog} disabled={submitting || !hours}>
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Time Logs */}
          <div className="space-y-2 max-h-[300px] overflow-y-auto">
            {loading ? (
              <div className="text-center py-4">
                <Loader2 className="w-5 h-5 animate-spin mx-auto" />
              </div>
            ) : timeLogs.length === 0 ? (
              <p className="text-center text-muted-foreground py-4">No time logged yet</p>
            ) : (
              timeLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start justify-between p-3 bg-secondary/30 rounded-lg group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{log.hours}h</span>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(log.logged_at), 'MMM d, yyyy')}
                      </span>
                    </div>
                    {log.description && (
                      <p className="text-sm text-muted-foreground mt-1">{log.description}</p>
                    )}
                  </div>
                  {log.user_id === user?.id && (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="opacity-0 group-hover:opacity-100 text-destructive"
                      onClick={() => handleDeleteTimeLog(log.id)}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
