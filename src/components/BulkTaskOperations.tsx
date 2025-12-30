import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { useApp, Task, TaskStatus, TaskPriority } from '@/context/AppContext';
import { api } from '@/lib/api';
import { useToast } from '@/hooks/use-toast';
import { MoreVertical, User, Tag, Trash2, CheckSquare } from 'lucide-react';

interface BulkTaskOperationsProps {
  selectedTasks: string[];
  onSelectionChange: (taskIds: string[]) => void;
  tasks: Task[];
}

export function BulkTaskOperations({ selectedTasks, onSelectionChange, tasks }: BulkTaskOperationsProps) {
  const { users, milestones, updateTask, deleteTask, refreshData } = useApp();
  const { toast } = useToast();
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showStatusDialog, setShowStatusDialog] = useState(false);
  const [showMilestoneDialog, setShowMilestoneDialog] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<TaskStatus>('todo');
  const [selectedMilestone, setSelectedMilestone] = useState<string>('');
  const [isProcessing, setIsProcessing] = useState(false);

  const selectedTasksData = tasks.filter(t => selectedTasks.includes(t.id));

  const handleBulkAssign = async () => {
    if (!selectedAssignee) return;
    
    setIsProcessing(true);
    try {
      await api.bulkUpdateTasks(selectedTasks, {
        assignee_id: selectedAssignee === 'unassign' ? null : selectedAssignee,
      });

      // Update local state
      for (const taskId of selectedTasks) {
        await updateTask(taskId, {
          assigneeId: selectedAssignee === 'unassign' ? null : selectedAssignee,
        });
      }

      toast({
        title: 'Success',
        description: `Assigned ${selectedTasks.length} task(s)`,
      });
      setShowAssignDialog(false);
      setSelectedAssignee('');
      onSelectionChange([]);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to assign tasks',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkStatusChange = async () => {
    setIsProcessing(true);
    try {
      await api.bulkUpdateTasks(selectedTasks, {
        status: selectedStatus,
      });

      // Update local state
      for (const taskId of selectedTasks) {
        await updateTask(taskId, { status: selectedStatus });
      }

      toast({
        title: 'Success',
        description: `Updated status for ${selectedTasks.length} task(s)`,
      });
      setShowStatusDialog(false);
      onSelectionChange([]);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to update task status',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkMilestoneChange = async () => {
    if (!selectedMilestone) return;
    
    setIsProcessing(true);
    try {
      await api.bulkUpdateTasks(selectedTasks, {
        milestone_id: selectedMilestone,
      });

      // Update local state
      for (const taskId of selectedTasks) {
        await updateTask(taskId, { milestoneId: selectedMilestone });
      }

      toast({
        title: 'Success',
        description: `Moved ${selectedTasks.length} task(s) to milestone`,
      });
      setShowMilestoneDialog(false);
      setSelectedMilestone('');
      onSelectionChange([]);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to move tasks',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!confirm(`Are you sure you want to delete ${selectedTasks.length} task(s)?`)) {
      return;
    }

    setIsProcessing(true);
    try {
      await api.bulkDeleteTasks(selectedTasks);

      // Update local state
      for (const taskId of selectedTasks) {
        deleteTask(taskId);
      }

      toast({
        title: 'Success',
        description: `Deleted ${selectedTasks.length} task(s)`,
      });
      onSelectionChange([]);
    } catch (error: any) {
      toast({
        variant: 'destructive',
        title: 'Error',
        description: error.message || 'Failed to delete tasks',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  if (selectedTasks.length === 0) {
    return null;
  }

  return (
    <>
      <div className="flex items-center gap-2 p-3 bg-primary/10 border border-primary/20 rounded-lg">
        <CheckSquare className="w-4 h-4 text-primary" />
        <span className="text-sm font-medium">
          {selectedTasks.length} task{selectedTasks.length !== 1 ? 's' : ''} selected
        </span>
        <div className="flex-1" />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <MoreVertical className="w-4 h-4 mr-2" />
              Bulk Actions
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => setShowAssignDialog(true)}>
              <User className="w-4 h-4 mr-2" />
              Assign
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowStatusDialog(true)}>
              <Tag className="w-4 h-4 mr-2" />
              Change Status
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setShowMilestoneDialog(true)}>
              <Tag className="w-4 h-4 mr-2" />
              Move to Milestone
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem 
              onClick={handleBulkDelete}
              className="text-destructive focus:text-destructive"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onSelectionChange([])}
        >
          Clear
        </Button>
      </div>

      {/* Assign Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Tasks</DialogTitle>
            <DialogDescription>
              Assign {selectedTasks.length} task(s) to a team member
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={selectedAssignee} onValueChange={setSelectedAssignee}>
              <SelectTrigger>
                <SelectValue placeholder="Select assignee" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unassign">Unassign</SelectItem>
                {users.map(user => (
                  <SelectItem key={user.id} value={user.id}>
                    {user.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkAssign} disabled={isProcessing || !selectedAssignee}>
              Assign
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Status Dialog */}
      <Dialog open={showStatusDialog} onOpenChange={setShowStatusDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Status</DialogTitle>
            <DialogDescription>
              Change status for {selectedTasks.length} task(s)
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={selectedStatus} onValueChange={(v) => setSelectedStatus(v as TaskStatus)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todo">To Do</SelectItem>
                <SelectItem value="in-progress">In Progress</SelectItem>
                <SelectItem value="done">Done</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowStatusDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkStatusChange} disabled={isProcessing}>
              Update
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Milestone Dialog */}
      <Dialog open={showMilestoneDialog} onOpenChange={setShowMilestoneDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Move to Milestone</DialogTitle>
            <DialogDescription>
              Move {selectedTasks.length} task(s) to a milestone
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <Select value={selectedMilestone} onValueChange={setSelectedMilestone}>
              <SelectTrigger>
                <SelectValue placeholder="Select milestone" />
              </SelectTrigger>
              <SelectContent>
                {milestones.map(milestone => (
                  <SelectItem key={milestone.id} value={milestone.id}>
                    {milestone.title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMilestoneDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleBulkMilestoneChange} disabled={isProcessing || !selectedMilestone}>
              Move
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

