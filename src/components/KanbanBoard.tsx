import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { useApp, Task, TaskStatus } from '@/context/AppContext';
import { TaskCard } from './TaskCard';
import { cn } from '@/lib/utils';
import { Circle, Clock, CheckCircle2 } from 'lucide-react';

interface KanbanBoardProps {
  tasks: Task[];
}

const columns: { id: TaskStatus; title: string; icon: typeof Circle }[] = [
  { id: 'todo', title: 'To Do', icon: Circle },
  { id: 'in-progress', title: 'In Progress', icon: Clock },
  { id: 'done', title: 'Done', icon: CheckCircle2 },
];

export function KanbanBoard({ tasks }: KanbanBoardProps) {
  const { updateTask, users, reorderTasks } = useApp();

  const handleDragEnd = async (result: DropResult) => {
    if (!result.destination) return;

    const taskId = result.draggableId;
    const sourceStatus = result.source.droppableId as TaskStatus;
    const newStatus = result.destination.droppableId as TaskStatus;
    const sourceIndex = result.source.index;
    const destIndex = result.destination.index;

    // Get tasks in destination column (sorted by order)
    const tasksInDestColumn = tasks
      .filter((t) => t.status === newStatus)
      .sort((a, b) => a.order - b.order);

    await reorderTasks(taskId, newStatus, sourceIndex, destIndex, tasksInDestColumn);
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd}>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 min-h-[500px]">
        {columns.map((column) => {
          const columnTasks = tasks
            .filter((t) => t.status === column.id)
            .sort((a, b) => a.order - b.order);
          const Icon = column.icon;

          return (
            <div key={column.id} className="flex flex-col">
              <div className="flex items-center gap-2 mb-3 px-1">
                <Icon
                  className={cn(
                    'w-4 h-4',
                    column.id === 'done' && 'text-success',
                    column.id === 'in-progress' && 'text-warning',
                    column.id === 'todo' && 'text-muted-foreground'
                  )}
                />
                <h3 className="font-semibold text-sm">{column.title}</h3>
                <span className="text-xs text-muted-foreground bg-secondary px-1.5 py-0.5 rounded">
                  {columnTasks.length}
                </span>
              </div>

              <Droppable droppableId={column.id}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={cn(
                      'flex-1 bg-secondary/30 rounded-lg p-2 space-y-2 min-h-[200px] transition-colors',
                      snapshot.isDraggingOver && 'bg-primary/10 border-2 border-dashed border-primary/30'
                    )}
                  >
                    <AnimatePresence mode="popLayout">
                      {columnTasks.map((task, index) => {
                        const assignee = users.find((u) => u.id === task.assigneeId);
                        return (
                          <Draggable key={task.id} draggableId={task.id} index={index}>
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={cn(
                                  snapshot.isDragging && 'opacity-90 rotate-2'
                                )}
                              >
                                <TaskCard task={task} assignee={assignee} />
                              </div>
                            )}
                          </Draggable>
                        );
                      })}
                    </AnimatePresence>
                    {provided.placeholder}
                    {columnTasks.length === 0 && !snapshot.isDraggingOver && (
                      <div className="text-center text-muted-foreground text-sm py-8">
                        No tasks
                      </div>
                    )}
                  </div>
                )}
              </Droppable>
            </div>
          );
        })}
      </div>
    </DragDropContext>
  );
}
