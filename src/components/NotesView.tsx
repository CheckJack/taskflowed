import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useApp } from '@/context/AppContext';
import { useDebounce } from '@/hooks/useDebounce';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { 
  Plus, FileText, Lock, Users, Share2, Edit, Trash2, Search, X, 
  Star, StarOff, Filter, SortAsc, SortDesc, Tag, Download, 
  Grid3x3, List, Maximize2, XCircle, Hash
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { CreateNoteDialog } from './CreateNoteDialog';
import { NoteDetailDialog } from './NoteDetailDialog';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { toast } from '@/hooks/use-toast';

interface Note {
  id: string;
  title: string;
  content: string;
  user_id: string;
  is_private: boolean;
  is_favorite?: boolean;
  created_at: string;
  updated_at: string;
  project_id?: string;
  task_id?: string;
  access_type?: 'owner' | 'collaborator' | 'shared';
  tags?: string[];
  collaborators?: Array<{
    id: string;
    user_id: string;
    can_edit: boolean;
    name?: string;
    email?: string;
    avatar?: string;
  }>;
  shared_with?: Array<{
    id: string;
    user_id: string;
    name?: string;
    email?: string;
    avatar?: string;
  }>;
}

type FilterType = 'all' | 'my' | 'shared' | 'collaborations';
type SortType = 'updated_desc' | 'updated_asc' | 'title_asc' | 'title_desc' | 'created_asc' | 'created_desc' | 'favorite';
type ViewMode = 'list' | 'grid';

export function NotesView() {
  const { user } = useAuth();
  const { projects } = useApp();
  const [notes, setNotes] = useState<Note[]>([]);
  const [tags, setTags] = useState<Array<{ tag_name: string; count: number }>>([]);
  const [loading, setLoading] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [sort, setSort] = useState<SortType>('updated_desc');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [error, setError] = useState<string | null>(null);

  const debouncedSearch = useDebounce(searchQuery, 300);

  const loadNotes = async () => {
    try {
      setLoading(true);
      setError(null);
      const params: any = {
        filter: filter === 'all' ? undefined : filter,
        sort,
        search: debouncedSearch || undefined,
        favorite: showFavoritesOnly || undefined,
      };
      if (selectedTag) params.tag = selectedTag;
      if (selectedProject) params.project_id = selectedProject;

      const data = await api.getNotes(params);
      setNotes(data);
    } catch (error: any) {
      console.error('Failed to load notes:', error);
      setError(error.message || 'Failed to load notes');
      toast({
        title: 'Error',
        description: error.message || 'Failed to load notes',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const loadTags = async () => {
    try {
      const data = await api.getNoteTags();
      setTags(data);
    } catch (error) {
      console.error('Failed to load tags:', error);
    }
  };

  useEffect(() => {
    loadNotes();
  }, [filter, sort, debouncedSearch, selectedTag, selectedProject, showFavoritesOnly]);

  useEffect(() => {
    loadTags();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Cmd/Ctrl + K for search
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const searchInput = document.querySelector('input[placeholder*="Search"]') as HTMLInputElement;
        searchInput?.focus();
      }
      // Cmd/Ctrl + N for new note
      if ((e.metaKey || e.ctrlKey) && e.key === 'n' && !e.shiftKey) {
        e.preventDefault();
        setShowCreateDialog(true);
      }
      // Escape to close dialogs
      if (e.key === 'Escape') {
        if (selectedNote) setSelectedNote(null);
        if (showCreateDialog) setShowCreateDialog(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedNote, showCreateDialog]);

  const handleCreateNote = async (noteData: { title: string; content: string; is_private: boolean; project_id?: string; tags?: string[] }) => {
    try {
      await api.createNote(noteData);
      await loadNotes();
      await loadTags();
      setShowCreateDialog(false);
      toast({
        title: 'Note created',
        description: 'Your note has been created successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create note',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteNote = async (noteId: string) => {
    try {
      await api.deleteNote(noteId);
      await loadNotes();
      setShowDeleteDialog(null);
      if (selectedNote?.id === noteId) {
        setSelectedNote(null);
      }
      toast({
        title: 'Note deleted',
        description: 'The note has been deleted successfully.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete note',
        variant: 'destructive',
      });
    }
  };

  const handleToggleFavorite = async (noteId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await api.toggleNoteFavorite(noteId);
      await loadNotes();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update favorite',
        variant: 'destructive',
      });
    }
  };

  const handleExportNote = async (note: Note, format: 'markdown' | 'json') => {
    try {
      const content = await api.exportNote(note.id, format);
      const blob = format === 'markdown' 
        ? new Blob([content], { type: 'text/markdown' })
        : new Blob([JSON.stringify(content, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${note.title.replace(/[^a-z0-9]/gi, '_')}.${format === 'markdown' ? 'md' : 'json'}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast({
        title: 'Export successful',
        description: `Note exported as ${format === 'markdown' ? 'Markdown' : 'JSON'}`,
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to export note',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateNote = async () => {
    await loadNotes();
    await loadTags();
    if (selectedNote) {
      const updatedNote = await api.getNote(selectedNote.id);
      setSelectedNote(updatedNote);
    }
  };

  const filteredNotes = useMemo(() => {
    return notes; // Notes are already filtered by the API
  }, [notes]);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Notes</h1>
          <p className="text-sm text-muted-foreground mt-1">Create, share, and collaborate on notes</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}>
            {viewMode === 'list' ? <Grid3x3 className="w-4 h-4" /> : <List className="w-4 h-4" />}
          </Button>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-2" />
            New Note
          </Button>
        </div>
      </motion.div>

      {/* Filters and Search */}
      <motion.div variants={itemVariants} className="space-y-3">
        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search notes... (⌘K)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
          {searchQuery && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-1 top-1/2 transform -translate-y-1/2 h-6 w-6"
              onClick={() => setSearchQuery('')}
            >
              <X className="w-3 h-3" />
            </Button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filter} onValueChange={(value) => setFilter(value as FilterType)}>
            <SelectTrigger className="w-[140px]">
              <Filter className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Notes</SelectItem>
              <SelectItem value="my">My Notes</SelectItem>
              <SelectItem value="shared">Shared</SelectItem>
              <SelectItem value="collaborations">Collaborations</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sort} onValueChange={(value) => setSort(value as SortType)}>
            <SelectTrigger className="w-[160px]">
              <SortDesc className="w-4 h-4 mr-2" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="updated_desc">Recently Updated</SelectItem>
              <SelectItem value="updated_asc">Oldest Updated</SelectItem>
              <SelectItem value="created_desc">Newest</SelectItem>
              <SelectItem value="created_asc">Oldest</SelectItem>
              <SelectItem value="title_asc">Title A-Z</SelectItem>
              <SelectItem value="title_desc">Title Z-A</SelectItem>
              <SelectItem value="favorite">Favorites First</SelectItem>
            </SelectContent>
          </Select>

          <Button
            variant={showFavoritesOnly ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
          >
            <Star className={cn('w-4 h-4 mr-2', showFavoritesOnly && 'fill-current')} />
            Favorites
          </Button>

          {selectedTag && (
            <Badge variant="secondary" className="gap-1">
              <Hash className="w-3 h-3" />
              {selectedTag}
              <XCircle 
                className="w-3 h-3 cursor-pointer" 
                onClick={() => setSelectedTag(null)}
              />
            </Badge>
          )}

          {selectedProject && (
            <Badge variant="secondary" className="gap-1">
              {projects.find(p => p.id === selectedProject)?.name || 'Project'}
              <XCircle 
                className="w-3 h-3 cursor-pointer" 
                onClick={() => setSelectedProject(null)}
              />
            </Badge>
          )}

          {tags.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <Tag className="w-4 h-4 mr-2" />
                  Tags
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64">
                <div className="space-y-2">
                  <div className="font-semibold text-sm">Filter by Tag</div>
                  <div className="flex flex-wrap gap-1">
                    {tags.map((tag) => (
                      <Badge
                        key={tag.tag_name}
                        variant={selectedTag === tag.tag_name ? 'default' : 'outline'}
                        className="cursor-pointer"
                        onClick={() => setSelectedTag(selectedTag === tag.tag_name ? null : tag.tag_name)}
                      >
                        <Hash className="w-3 h-3 mr-1" />
                        {tag.tag_name} ({tag.count})
                      </Badge>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          {projects.length > 0 && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm">
                  <FileText className="w-4 h-4 mr-2" />
                  Project
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-64">
                <div className="space-y-2">
                  <div className="font-semibold text-sm">Filter by Project</div>
                  <div className="space-y-1">
                    <Button
                      variant={selectedProject === null ? 'default' : 'ghost'}
                      size="sm"
                      className="w-full justify-start"
                      onClick={() => setSelectedProject(null)}
                    >
                      All Projects
                    </Button>
                    {projects.map((project) => (
                      <Button
                        key={project.id}
                        variant={selectedProject === project.id ? 'default' : 'ghost'}
                        size="sm"
                        className="w-full justify-start"
                        onClick={() => setSelectedProject(selectedProject === project.id ? null : project.id)}
                      >
                        <div
                          className="w-3 h-3 rounded-sm mr-2"
                          style={{ backgroundColor: project.color }}
                        />
                        {project.name}
                      </Button>
                    ))}
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}
        </div>
      </motion.div>

      {/* Error State */}
      {error && (
        <motion.div variants={itemVariants}>
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <div className="text-destructive text-sm">{error}</div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Loading State */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : filteredNotes.length === 0 ? (
        <motion.div variants={itemVariants}>
          <Card className="border-dashed border-border rounded-xl">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                <FileText className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {searchQuery || selectedTag || selectedProject || showFavoritesOnly ? 'No notes found' : 'No notes yet'}
              </h3>
              <p className="text-sm text-muted-foreground mb-4 text-center">
                {searchQuery || selectedTag || selectedProject || showFavoritesOnly
                  ? 'Try adjusting your filters'
                  : 'Create your first note to get started'}
              </p>
              {!searchQuery && !selectedTag && !selectedProject && !showFavoritesOnly && (
                <Button onClick={() => setShowCreateDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Create Note
                </Button>
              )}
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <motion.div 
          variants={itemVariants} 
          className={cn(
            viewMode === 'grid' 
              ? 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4' 
              : 'grid gap-4'
          )}
        >
          {filteredNotes.map((note) => {
            const isOwner = note.user_id === user?.id;
            const isCollaborator = note.access_type === 'collaborator';
            const canEdit = isOwner || (isCollaborator && note.collaborators?.some(c => c.user_id === user?.id && c.can_edit));

            return (
              <motion.div
                key={note.id}
                variants={itemVariants}
                whileHover={{ scale: 1.01 }}
              >
                <Card
                  className={cn(
                    "cursor-pointer hover:border-primary/50 transition-colors rounded-xl",
                    note.is_favorite && "border-yellow-500/50"
                  )}
                  onClick={() => setSelectedNote(note)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-base sm:text-lg truncate">{note.title}</CardTitle>
                          {note.is_favorite && (
                            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500 shrink-0" />
                          )}
                        </div>
                        <div className="flex items-center gap-2 flex-wrap mb-2">
                          {note.is_private && (
                            <Badge variant="secondary" className="shrink-0">
                              <Lock className="w-3 h-3 mr-1" />
                              Private
                            </Badge>
                          )}
                          {note.access_type === 'collaborator' && (
                            <Badge variant="outline" className="shrink-0">
                              <Users className="w-3 h-3 mr-1" />
                              Collaborator
                            </Badge>
                          )}
                          {note.access_type === 'shared' && (
                            <Badge variant="outline" className="shrink-0">
                              <Share2 className="w-3 h-3 mr-1" />
                              Shared
                            </Badge>
                          )}
                          {note.tags && note.tags.length > 0 && (
                            <div className="flex items-center gap-1 flex-wrap">
                              {note.tags.slice(0, 3).map((tag) => (
                                <Badge key={tag} variant="outline" className="text-xs">
                                  <Hash className="w-2 h-2 mr-1" />
                                  {tag}
                                </Badge>
                              ))}
                              {note.tags.length > 3 && (
                                <Badge variant="outline" className="text-xs">
                                  +{note.tags.length - 3}
                                </Badge>
                              )}
                            </div>
                          )}
                        </div>
                        {note.content && (
                          <CardDescription className="text-sm line-clamp-2 mt-2">
                            {note.content.replace(/<[^>]*>/g, '').substring(0, 150)}
                            {note.content.replace(/<[^>]*>/g, '').length > 150 && '...'}
                          </CardDescription>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>Updated {formatDistanceToNow(new Date(note.updated_at), { addSuffix: true })}</span>
                        {note.collaborators && note.collaborators.length > 0 && (
                          <div className="flex items-center gap-1">
                            <Users className="w-3 h-3" />
                            <span>{note.collaborators.length}</span>
                          </div>
                        )}
                        {note.shared_with && note.shared_with.length > 0 && (
                          <div className="flex items-center gap-1">
                            <Share2 className="w-3 h-3" />
                            <span>{note.shared_with.length}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={(e) => handleToggleFavorite(note.id, e)}
                        >
                          {note.is_favorite ? (
                            <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                          ) : (
                            <Star className="w-4 h-4" />
                          )}
                        </Button>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Download className="w-4 h-4" />
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-40 p-2">
                            <div className="space-y-1">
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportNote(note, 'markdown');
                                }}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                Export Markdown
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="w-full justify-start"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleExportNote(note, 'json');
                                }}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                Export JSON
                              </Button>
                            </div>
                          </PopoverContent>
                        </Popover>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedNote(note);
                            }}
                          >
                            <Edit className="w-4 h-4" />
                          </Button>
                        )}
                        {isOwner && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={(e) => {
                              e.stopPropagation();
                              setShowDeleteDialog(note.id);
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <CreateNoteDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
        onCreate={handleCreateNote}
        projects={projects}
      />

      {selectedNote && (
        <NoteDetailDialog
          note={selectedNote}
          open={!!selectedNote}
          onOpenChange={(open) => !open && setSelectedNote(null)}
          onUpdate={handleUpdateNote}
          onDelete={(id) => setShowDeleteDialog(id)}
          projects={projects}
        />
      )}

      <AlertDialog open={!!showDeleteDialog} onOpenChange={(open) => !open && setShowDeleteDialog(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Note</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this note? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => showDeleteDialog && handleDeleteNote(showDeleteDialog)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
