import { useState } from 'react';
import { useApp, Task } from '@/context/AppContext';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { TaskCommentsView } from './TaskCommentsView';
import { TaskAttachmentsView } from './TaskAttachmentsView';
import { TaskDependenciesView } from './TaskDependenciesView';

interface TaskDetailDialogProps {
  task: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tasks: Task[];
}

export function TaskDetailDialog({ task, open, onOpenChange, tasks }: TaskDetailDialogProps) {
  if (!task) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{task.title}</DialogTitle>
          <DialogDescription>{task.description || 'No description'}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="comments" className="w-full">
          <TabsList>
            <TabsTrigger value="comments">Comments</TabsTrigger>
            <TabsTrigger value="attachments">Attachments</TabsTrigger>
            <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
          </TabsList>
          <TabsContent value="comments" className="mt-4">
            <TaskCommentsView taskId={task.id} />
          </TabsContent>
          <TabsContent value="attachments" className="mt-4">
            <TaskAttachmentsView taskId={task.id} />
          </TabsContent>
          <TabsContent value="dependencies" className="mt-4">
            <TaskDependenciesView task={task} tasks={tasks} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

