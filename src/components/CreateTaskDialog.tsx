import { useState, useEffect } from 'react';
import { useApp, TaskStatus, TaskPriority } from '@/context/AppContext';
import { api } from '@/lib/api';
import { TaskTemplate } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Calendar } from '@/components/ui/calendar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { format } from 'date-fns';
import { CalendarIcon, FileText, Repeat } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  milestoneId?: string;
  projectId?: string;
  initialAssigneeId?: string;
  initialProjectId?: string;
  initialMilestoneId?: string;
}

export function CreateTaskDialog({ 
  open, 
  onOpenChange, 
  milestoneId: propMilestoneId, 
  projectId: propProjectId,
  initialAssigneeId,
  initialProjectId,
  initialMilestoneId
}: CreateTaskDialogProps) {
  const { addTask, users, projects, milestones } = useApp();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState<string>(initialAssigneeId || '');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(propProjectId || initialProjectId || '');
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<string>(propMilestoneId || initialMilestoneId || '');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [deadline, setDeadline] = useState<Date | undefined>(undefined);
  const [startDate, setStartDate] = useState<Date | undefined>(undefined);
  const [estimatedHours, setEstimatedHours] = useState<string>('');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurrencePattern, setRecurrencePattern] = useState<'daily' | 'weekly' | 'monthly' | 'yearly'>('weekly');
  const [recurrenceInterval, setRecurrenceInterval] = useState(1);
  const [recurrenceEndDate, setRecurrenceEndDate] = useState<Date | undefined>(undefined);
  const [templates, setTemplates] = useState<TaskTemplate[]>([]);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');

  // Get milestones for selected project
  const availableMilestones = milestones.filter(m => m.projectId === selectedProjectId);

  // Update assignee and project/milestone when dialog opens or initial values change
  useEffect(() => {
    if (open) {
      if (initialAssigneeId) {
        setAssigneeId(initialAssigneeId);
      }
      // Use propProjectId/initialProjectId, with propProjectId taking precedence
      const projectId = propProjectId || initialProjectId || '';
      if (projectId) {
        setSelectedProjectId(projectId);
      }
      // Use propMilestoneId/initialMilestoneId, with propMilestoneId taking precedence
      const milestoneId = propMilestoneId || initialMilestoneId || '';
      if (milestoneId) {
        setSelectedMilestoneId(milestoneId);
      }
    }
  }, [initialAssigneeId, initialProjectId, initialMilestoneId, propProjectId, propMilestoneId, open]);

  // Reset milestone when project changes
  useEffect(() => {
    if (selectedProjectId && availableMilestones.length > 0) {
      // If current milestone is not in the new project, reset it
      if (!availableMilestones.find(m => m.id === selectedMilestoneId)) {
        // If we have a propMilestoneId or initialMilestoneId that matches, use it, otherwise use first
        const preferredMilestone = propMilestoneId || initialMilestoneId;
        if (preferredMilestone && availableMilestones.find(m => m.id === preferredMilestone)) {
          setSelectedMilestoneId(preferredMilestone);
        } else {
          setSelectedMilestoneId(availableMilestones[0].id);
        }
      }
    } else if (!selectedProjectId) {
      setSelectedMilestoneId('');
    }
  }, [selectedProjectId, availableMilestones, selectedMilestoneId, propMilestoneId, initialMilestoneId]);

  // Load templates
  useEffect(() => {
    if (open) {
      api.getTaskTemplates().then(setTemplates).catch(console.error);
    }
  }, [open]);

  // Apply template
  useEffect(() => {
    if (selectedTemplateId && templates.length > 0) {
      const template = templates.find(t => t.id === selectedTemplateId);
      if (template) {
        setTitle(template.title);
        setDescription(template.description || '');
        setPriority(template.priority);
        setEstimatedHours(template.estimatedHours?.toString() || '');
      }
    }
  }, [selectedTemplateId, templates]);

  // Reset form when dialog closes
  useEffect(() => {
    if (!open) {
      setTitle('');
      setDescription('');
      setAssigneeId(initialAssigneeId || '');
      setSelectedProjectId(propProjectId || initialProjectId || '');
      setSelectedMilestoneId(propMilestoneId || initialMilestoneId || '');
      setPriority('medium');
      setDeadline(undefined);
      setStartDate(undefined);
      setEstimatedHours('');
      setIsRecurring(false);
      setRecurrencePattern('weekly');
      setRecurrenceInterval(1);
      setRecurrenceEndDate(undefined);
      setSelectedTemplateId('');
    }
  }, [open, initialAssigneeId, propProjectId, initialProjectId, propMilestoneId, initialMilestoneId]);

  const handleSubmit = async () => {
    if (!title.trim() || !deadline || !selectedProjectId || !selectedMilestoneId) return;

    const taskData = {
      title: title.trim(),
      description: description.trim(),
      status: 'todo' as TaskStatus,
      priority,
      assigneeId: assigneeId || null,
      milestoneId: selectedMilestoneId,
      projectId: selectedProjectId,
      deadline,
      startDate: startDate || undefined,
      estimatedHours: estimatedHours ? parseFloat(estimatedHours) : null,
      actualHours: null,
      isRecurring: isRecurring || undefined,
      recurrencePattern: isRecurring ? recurrencePattern : undefined,
      recurrenceInterval: isRecurring ? recurrenceInterval : undefined,
      recurrenceEndDate: isRecurring ? recurrenceEndDate : undefined,
    };

    await addTask(taskData);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Create New Task</DialogTitle>
          <DialogDescription>
            Add a new task to a project and milestone
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Template selection */}
          {templates.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="template">Template (optional)</Label>
              <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                <SelectTrigger id="template">
                  <SelectValue placeholder="Select a template" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None</SelectItem>
                  {templates.map(template => (
                    <SelectItem key={template.id} value={template.id}>
                      <div className="flex items-center gap-2">
                        <FileText className="w-4 h-4" />
                        {template.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter task title..."
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter task description..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="project">Project</Label>
              <Select value={selectedProjectId} onValueChange={setSelectedProjectId}>
                <SelectTrigger id="project">
                  <SelectValue placeholder="Select project" />
                </SelectTrigger>
                <SelectContent>
                  {projects.map((project) => (
                    <SelectItem key={project.id} value={project.id}>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-3 h-3 rounded-sm"
                          style={{ backgroundColor: project.color }}
                        />
                        {project.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="milestone">Milestone</Label>
              <Select 
                value={selectedMilestoneId} 
                onValueChange={setSelectedMilestoneId}
                disabled={!selectedProjectId || availableMilestones.length === 0}
              >
                <SelectTrigger id="milestone">
                  <SelectValue placeholder={!selectedProjectId ? "Select project first" : availableMilestones.length === 0 ? "No milestones" : "Select milestone"} />
                </SelectTrigger>
                <SelectContent>
                  {availableMilestones.map((milestone) => (
                    <SelectItem key={milestone.id} value={milestone.id}>
                      {milestone.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Responsible</Label>
              <Select value={assigneeId} onValueChange={setAssigneeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select assignee" />
                </SelectTrigger>
                <SelectContent>
                  {users.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-full bg-secondary flex items-center justify-center text-[10px] font-medium">
                          {user.avatar}
                        </div>
                        {user.name}
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={(v) => setPriority(v as TaskPriority)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="low">Low</SelectItem>
                  <SelectItem value="medium">Medium</SelectItem>
                  <SelectItem value="high">High</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Start Date (optional)</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !startDate && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {startDate ? format(startDate, 'PPP') : 'Select'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={startDate}
                    onSelect={setStartDate}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            <div className="space-y-2">
              <Label>Deadline</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'w-full justify-start text-left font-normal',
                      !deadline && 'text-muted-foreground'
                    )}
                  >
                    <CalendarIcon className="mr-2 h-4 w-4" />
                    {deadline ? format(deadline, 'PPP') : 'Select'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <Calendar
                    mode="single"
                    selected={deadline}
                    onSelect={setDeadline}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="estimatedHours">Estimated Hours</Label>
              <Input
                id="estimatedHours"
                type="number"
                min="0"
                step="0.5"
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                placeholder="e.g. 4"
              />
            </div>
          </div>

          {/* Recurring task options */}
          <div className="space-y-3 border-t pt-4">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="recurring"
                checked={isRecurring}
                onCheckedChange={(checked) => setIsRecurring(checked === true)}
              />
              <Label htmlFor="recurring" className="flex items-center gap-2 cursor-pointer">
                <Repeat className="w-4 h-4" />
                Recurring Task
              </Label>
            </div>

            {isRecurring && (
              <div className="space-y-3 pl-6 border-l-2">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Pattern</Label>
                    <Select value={recurrencePattern} onValueChange={(v) => setRecurrencePattern(v as any)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="daily">Daily</SelectItem>
                        <SelectItem value="weekly">Weekly</SelectItem>
                        <SelectItem value="monthly">Monthly</SelectItem>
                        <SelectItem value="yearly">Yearly</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="interval">Interval</Label>
                    <Input
                      id="interval"
                      type="number"
                      min="1"
                      value={recurrenceInterval}
                      onChange={(e) => setRecurrenceInterval(parseInt(e.target.value) || 1)}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>End Date (optional)</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className={cn(
                          'w-full justify-start text-left font-normal',
                          !recurrenceEndDate && 'text-muted-foreground'
                        )}
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {recurrenceEndDate ? format(recurrenceEndDate, 'PPP') : 'No end date'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={recurrenceEndDate}
                        onSelect={setRecurrenceEndDate}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit} 
            disabled={!title.trim() || !deadline || !selectedProjectId || !selectedMilestoneId}
          >
            Create Task
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
