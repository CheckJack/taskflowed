import { useState } from 'react';
import { motion } from 'framer-motion';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { LayoutDashboard, FolderKanban, Bell, Settings, Plus, ChevronRight, Trash2, LogOut, GripVertical, BarChart3, Activity, Video, Users, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CreateProjectDialog } from '@/components/CreateProjectDialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface SidebarProps {
  onNavigate: (view: 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes') => void;
  onOpenNotifications: () => void;
  currentView: string;
  isMobile?: boolean;
}

export function Sidebar({ onNavigate, onOpenNotifications, currentView, isMobile }: SidebarProps) {
  const { projects, selectedProjectId, setSelectedProjectId, unreadNotificationCount, deleteProject, reorderProjects } = useApp();
  const { signOut } = useAuth();
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<string | null>(null);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'logs', label: 'Activity Logs', icon: Activity },
    { id: 'meetings', label: 'Meetings', icon: Video },
    { id: 'team', label: 'Team Members', icon: Users },
    { id: 'notes', label: 'Notes', icon: FileText },
  ];

  const handleDeleteProject = async () => {
    if (projectToDelete) {
      await deleteProject(projectToDelete);
      setProjectToDelete(null);
    }
  };

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) return;
    
    const sourceIndex = result.source.index;
    const destIndex = result.destination.index;
    
    if (sourceIndex === destIndex) return;
    
    reorderProjects(sourceIndex, destIndex);
  };

  const sidebarContent = (
    <>
      {/* Logo */}
      <div className="p-4 sm:p-6 border-b border-sidebar-border">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-gradient-to-br from-primary to-[hsl(180_70%_45%)] flex items-center justify-center shadow-[0_0_20px_hsl(168_84%_50%_/_0.3)]">
            <FolderKanban className="w-4 h-4 sm:w-5 sm:h-5 text-primary-foreground" />
          </div>
          <span className="text-base sm:text-lg font-semibold text-foreground">TaskFlow</span>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3 sm:p-4 space-y-1 sm:space-y-2 overflow-y-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            onClick={() => onNavigate(item.id as 'dashboard' | 'project' | 'settings' | 'analytics' | 'logs' | 'meetings' | 'team' | 'notes')}
            className={cn(
              'w-full flex items-center gap-3 px-3 py-2 sm:py-2.5 rounded-lg text-sm font-medium transition-all',
              currentView === item.id
                ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                : 'text-sidebar-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-accent-foreground'
            )}
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </button>
        ))}

        {/* Projects Section */}
        <div className="pt-4 sm:pt-6">
          <div className="flex items-center justify-between px-3 mb-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Projects
            </span>
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-6 w-6"
              onClick={() => setShowCreateProject(true)}
            >
              <Plus className="w-3 h-3" />
            </Button>
          </div>
          
          <DragDropContext onDragEnd={handleDragEnd}>
            <Droppable droppableId="projects">
              {(provided) => (
                <div
                  {...provided.droppableProps}
                  ref={provided.innerRef}
                  className="space-y-1"
                >
                  {projects.map((project, index) => (
                    <Draggable key={project.id} draggableId={project.id} index={index}>
                      {(provided, snapshot) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          className={cn(
                            'flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all group',
                            selectedProjectId === project.id && currentView === 'project'
                              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                              : 'text-sidebar-foreground hover:bg-sidebar-accent/50',
                            snapshot.isDragging && 'bg-sidebar-accent shadow-lg'
                          )}
                        >
                          <div
                            {...provided.dragHandleProps}
                            className="opacity-0 group-hover:opacity-100 transition-opacity cursor-grab active:cursor-grabbing"
                          >
                            <GripVertical className="w-3 h-3 text-muted-foreground" />
                          </div>
                          <button
                            onClick={() => {
                              setSelectedProjectId(project.id);
                              onNavigate('project');
                            }}
                            className="flex items-center gap-3 flex-1 min-w-0"
                          >
                            <div
                              className="w-3 h-3 rounded-sm shrink-0"
                              style={{ backgroundColor: project.color }}
                            />
                            <span className="flex-1 text-left truncate">{project.name}</span>
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setProjectToDelete(project.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-destructive/20 rounded"
                          >
                            <Trash2 className="w-3 h-3 text-destructive" />
                          </button>
                          <ChevronRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              )}
            </Droppable>
          </DragDropContext>
        </div>
      </nav>

      {/* Footer */}
      <div className="p-3 sm:p-4 border-t border-sidebar-border space-y-1">
        <button 
          onClick={onOpenNotifications}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-sidebar-accent/50 transition-all relative"
        >
          <Bell className="w-4 h-4" />
          Notifications
          {unreadNotificationCount > 0 && (
            <span className="absolute right-3 w-5 h-5 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
              {unreadNotificationCount}
            </span>
          )}
        </button>
        <button 
          onClick={() => onNavigate('settings')}
          className={cn(
            'w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-all',
            currentView === 'settings'
              ? 'bg-sidebar-accent text-sidebar-accent-foreground'
              : 'text-sidebar-foreground hover:bg-sidebar-accent/50'
          )}
        >
          <Settings className="w-4 h-4" />
          Settings
        </button>
        <button 
          onClick={signOut}
          className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-sidebar-foreground hover:bg-destructive/20 hover:text-destructive transition-all"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <>
      {isMobile ? (
        <div className="h-full bg-sidebar flex flex-col">
          {sidebarContent}
        </div>
      ) : (
        <motion.aside
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          className="w-64 h-screen bg-sidebar border-r border-sidebar-border flex flex-col"
        >
          {sidebarContent}
        </motion.aside>
      )}

      <CreateProjectDialog 
        open={showCreateProject} 
        onOpenChange={setShowCreateProject} 
      />

      <AlertDialog open={!!projectToDelete} onOpenChange={() => setProjectToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Project</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this project? This will also delete all milestones and tasks within it. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteProject} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
