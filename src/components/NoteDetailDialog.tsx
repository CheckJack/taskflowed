import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RichTextEditor } from '@/components/RichTextEditor';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Lock, Users, Share2, Edit, Save, X, Plus, Trash2, Check, Star, Download, Hash, Maximize2, Minimize2, FileText, History, Link2, Folder, Bell, Paperclip, MessageSquare, Copy, GitMerge, Calendar, Clock, Shield } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { toast } from '@/hooks/use-toast';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

interface Project {
  id: string;
  name: string;
  color: string;
}

interface Note {
  id: string;
  title: string;
  content: string;
  user_id: string;
  is_private: boolean;
  is_favorite?: boolean;
  project_id?: string;
  task_id?: string;
  tags?: string[];
  created_at: string;
  updated_at: string;
  access_type?: 'owner' | 'collaborator' | 'shared';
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

interface NoteDetailDialogProps {
  note: Note;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onUpdate: () => void;
  onDelete: (id: string) => void;
  projects?: Project[];
}

export function NoteDetailDialog({
  note: initialNote,
  open,
  onOpenChange,
  onUpdate,
  onDelete,
  projects = [],
}: NoteDetailDialogProps) {
  const { user } = useAuth();
  const [note, setNote] = useState<Note>(initialNote);
  const [isEditing, setIsEditing] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [title, setTitle] = useState(initialNote.title);
  const [content, setContent] = useState(initialNote.content);
  const [isPrivate, setIsPrivate] = useState(initialNote.is_private);
  const [tags, setTags] = useState<string[]>(initialNote.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [selectedProject, setSelectedProject] = useState<string>(initialNote.project_id || '');
  const [availableTags, setAvailableTags] = useState<Array<{ tag_name: string; count: number }>>([]);
  const [saving, setSaving] = useState(false);
  const [togglingFavorite, setTogglingFavorite] = useState(false);
  const [showUserSearch, setShowUserSearch] = useState(false);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  
  // New feature states
  const [versions, setVersions] = useState<any[]>([]);
  const [links, setLinks] = useState<{ outgoing: any[]; incoming: any[] }>({ outgoing: [], incoming: [] });
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>(initialNote.category_id || '');
  const [reminders, setReminders] = useState<any[]>([]);
  const [attachments, setAttachments] = useState<any[]>([]);
  const [comments, setComments] = useState<any[]>([]);
  const [commentInput, setCommentInput] = useState('');
  const [activeTab, setActiveTab] = useState('content');

  useEffect(() => {
    if (open) {
      loadTags();
      loadVersions();
      loadLinks();
      loadCategories();
      loadReminders();
      loadAttachments();
      loadComments();
    }
  }, [open, note.id]);

  const loadTags = async () => {
    try {
      const data = await api.getNoteTags();
      setAvailableTags(data);
    } catch (error) {
      console.error('Failed to load tags:', error);
    }
  };

  useEffect(() => {
    if (open) {
      setNote(initialNote);
      setTitle(initialNote.title);
      setContent(initialNote.content);
      setIsPrivate(initialNote.is_private);
      setTags(initialNote.tags || []);
      setSelectedProject(initialNote.project_id || '');
      setSelectedCategory((initialNote as any).category_id || '');
      setIsEditing(false);
      setIsFullscreen(false);
      // Reload all data when note changes
      if (initialNote.id) {
        loadVersions();
        loadLinks();
        loadReminders();
        loadAttachments();
        loadComments();
      }
    }
  }, [initialNote, open]);

  const isOwner = note.user_id === user?.id;
  const isCollaborator = note.access_type === 'collaborator';
  const canEdit = isOwner || (isCollaborator && note.collaborators?.some(c => c.user_id === user?.id && c.can_edit));

  const handleSave = async () => {
    try {
      setSaving(true);
      await api.updateNote(note.id, {
        title,
        content,
        is_private: isPrivate,
        tags: tags,
        project_id: selectedProject || undefined,
        category_id: selectedCategory || undefined,
      });
      setIsEditing(false);
      onUpdate();
      await loadVersions(); // Reload versions after update
      toast({
        title: 'Note updated',
        description: 'Your changes have been saved.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update note',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleFavorite = async () => {
    try {
      setTogglingFavorite(true);
      await api.toggleNoteFavorite(note.id);
      onUpdate();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to update favorite',
        variant: 'destructive',
      });
    } finally {
      setTogglingFavorite(false);
    }
  };

  const handleExportNote = async (format: 'markdown' | 'json') => {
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

  const handleAddTag = () => {
    const tag = tagInput.trim().toLowerCase();
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      handleAddTag();
    }
  };

  const handleSearchUsers = async (query: string) => {
    try {
      setSearching(true);
      // If query is empty, search with '*' to get all users, otherwise use the query
      const searchQuery = query.trim() || '*';
      const results = await api.searchUsers(searchQuery);
      // Filter out current user and existing collaborators/shares
      const existingUserIds = new Set([
        user?.id,
        ...(note.collaborators?.map(c => c.user_id) || []),
        ...(note.shared_with?.map(s => s.user_id) || []),
      ]);
      setSearchResults(results.filter((u: any) => !existingUserIds.has(u.id)));
    } catch (error) {
      console.error('Failed to search users:', error);
      toast({
        title: 'Error',
        description: 'Failed to search users. Please try again.',
        variant: 'destructive',
      });
    } finally {
      setSearching(false);
    }
  };

  const handleAddCollaborator = async (userId: string) => {
    try {
      await api.addNoteCollaborator(note.id, userId, true);
      onUpdate();
      setShowUserSearch(false);
      setUserSearchQuery('');
      toast({
        title: 'Collaborator added',
        description: 'The user can now edit this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to add collaborator',
        variant: 'destructive',
      });
    }
  };

  const handleRemoveCollaborator = async (userId: string) => {
    try {
      await api.removeNoteCollaborator(note.id, userId);
      onUpdate();
      toast({
        title: 'Collaborator removed',
        description: 'The user no longer has access to this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to remove collaborator',
        variant: 'destructive',
      });
    }
  };

  const handleShare = async (userId: string) => {
    try {
      await api.shareNote(note.id, userId);
      onUpdate();
      setShowUserSearch(false);
      setUserSearchQuery('');
      toast({
        title: 'Note shared',
        description: 'The user can now view this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to share note',
        variant: 'destructive',
      });
    }
  };

  const handleUnshare = async (userId: string) => {
    try {
      await api.unshareNote(note.id, userId);
      onUpdate();
      toast({
        title: 'Note unshared',
        description: 'The user no longer has access to this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to unshare note',
        variant: 'destructive',
      });
    }
  };

  // New feature handlers
  const loadVersions = async () => {
    try {
      const data = await api.getNoteVersions(note.id);
      setVersions(data);
    } catch (error) {
      console.error('Failed to load versions:', error);
    }
  };

  const loadLinks = async () => {
    try {
      const data = await api.getNoteLinks(note.id);
      setLinks(data);
    } catch (error) {
      console.error('Failed to load links:', error);
    }
  };

  const loadCategories = async () => {
    try {
      const data = await api.getNoteCategories();
      setCategories(data || []);
    } catch (error) {
      console.error('Failed to load categories:', error);
      setCategories([]); // Set empty array on error
    }
  };

  const loadReminders = async () => {
    try {
      const data = await api.getNoteReminders(note.id);
      setReminders(data);
    } catch (error) {
      console.error('Failed to load reminders:', error);
    }
  };

  const loadAttachments = async () => {
    try {
      const data = await api.getNoteAttachments(note.id);
      setAttachments(data);
    } catch (error) {
      console.error('Failed to load attachments:', error);
    }
  };

  const loadComments = async () => {
    try {
      const data = await api.getNoteComments(note.id);
      setComments(data);
    } catch (error) {
      console.error('Failed to load comments:', error);
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    try {
      await api.restoreNoteVersion(note.id, versionId);
      await loadVersions();
      onUpdate();
      toast({
        title: 'Version restored',
        description: 'The note has been restored to the selected version.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to restore version',
        variant: 'destructive',
      });
    }
  };

  const handleCreateReminder = async () => {
    const reminderDate = prompt('Enter reminder date (YYYY-MM-DD HH:MM):');
    if (!reminderDate) return;

    try {
      await api.createNoteReminder(note.id, {
        reminder_date: new Date(reminderDate).toISOString(),
      });
      await loadReminders();
      toast({
        title: 'Reminder created',
        description: 'A reminder has been set for this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to create reminder',
        variant: 'destructive',
      });
    }
  };

  const handleUploadAttachment = async (file: File) => {
    try {
      await api.uploadNoteAttachment(note.id, file);
      await loadAttachments();
      toast({
        title: 'Attachment uploaded',
        description: 'The file has been attached to this note.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to upload attachment',
        variant: 'destructive',
      });
    }
  };

  const handleDeleteAttachment = async (attachmentId: string) => {
    try {
      await api.deleteNoteAttachment(attachmentId);
      await loadAttachments();
      toast({
        title: 'Attachment deleted',
        description: 'The attachment has been removed.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to delete attachment',
        variant: 'destructive',
      });
    }
  };

  const handleCreateComment = async () => {
    if (!commentInput.trim()) return;

    try {
      await api.createNoteComment(note.id, { content: commentInput });
      setCommentInput('');
      await loadComments();
      toast({
        title: 'Comment added',
        description: 'Your comment has been added.',
      });
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to add comment',
        variant: 'destructive',
      });
    }
  };

  const handleDuplicateNote = async () => {
    try {
      const duplicated = await api.duplicateNote(note.id);
      toast({
        title: 'Note duplicated',
        description: 'A copy of this note has been created.',
      });
      onUpdate();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to duplicate note',
        variant: 'destructive',
      });
    }
  };

  const handleMergeNote = async () => {
    const sourceNoteId = prompt('Enter the ID of the note to merge from:');
    if (!sourceNoteId) return;

    try {
      await api.mergeNotes(note.id, sourceNoteId);
      toast({
        title: 'Notes merged',
        description: 'The notes have been merged successfully.',
      });
      onUpdate();
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message || 'Failed to merge notes',
        variant: 'destructive',
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(
        "sm:max-w-4xl max-h-[90vh] overflow-y-auto",
        isFullscreen && "max-w-[95vw] max-h-[95vh]"
      )}>
        <DialogHeader>
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1">
              {isEditing ? (
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="text-lg font-semibold mb-2"
                  placeholder="Note title..."
                />
              ) : (
                <DialogTitle className="text-lg sm:text-xl flex items-center gap-2">
                  {note.title}
                  {note.is_favorite && (
                    <Star className="w-5 h-5 text-yellow-500 fill-yellow-500" />
                  )}
                </DialogTitle>
              )}
              <DialogDescription className="mt-1">
                Updated {formatDistanceToNow(new Date(note.updated_at), { addSuffix: true })}
              </DialogDescription>
            </div>
            <div className="flex items-center gap-2">
              {!isEditing && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleToggleFavorite}
                    disabled={togglingFavorite}
                  >
                    {note.is_favorite ? (
                      <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                    ) : (
                      <Star className="w-4 h-4" />
                    )}
                  </Button>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="ghost" size="sm">
                        <Download className="w-4 h-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-40 p-2">
                      <div className="space-y-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => handleExportNote('markdown')}
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Export Markdown
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full justify-start"
                          onClick={() => handleExportNote('json')}
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Export JSON
                        </Button>
                      </div>
                    </PopoverContent>
                  </Popover>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setIsFullscreen(!isFullscreen)}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-4 h-4" />
                    ) : (
                      <Maximize2 className="w-4 h-4" />
                    )}
                  </Button>
                </>
              )}
              {isEditing ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setTitle(note.title);
                      setContent(note.content);
                      setIsPrivate(note.is_private);
                      setTags(note.tags || []);
                      setSelectedProject(note.project_id || '');
                      setIsEditing(false);
                    }}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Cancel
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSave}
                    disabled={saving || !title.trim()}
                  >
                    <Save className="w-4 h-4 mr-2" />
                    {saving ? 'Saving...' : 'Save'}
                  </Button>
                </>
              ) : (
                canEdit && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(true)}
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                )
              )}
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="content">Content</TabsTrigger>
            <TabsTrigger value="links">Links</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="attachments">Files</TabsTrigger>
            <TabsTrigger value="comments">Comments</TabsTrigger>
          </TabsList>

          <TabsContent value="content" className="space-y-4">
            {isEditing ? (
            <>
              {projects.length > 0 && isOwner && (
                <div className="space-y-2">
                  <Label htmlFor="project">Project</Label>
                  <Select value={selectedProject} onValueChange={setSelectedProject}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a project..." />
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
              )}
              {categories.length > 0 && isOwner && (
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label>Content</Label>
                <div className={cn("h-[400px]", isFullscreen && "h-[70vh]")}>
                  <RichTextEditor
                    content={content}
                    onChange={setContent}
                    placeholder="Write your note content here..."
                    editable={true}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="tags">Tags</Label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {tags.map((tag) => (
                    <Badge key={tag} variant="secondary" className="gap-1">
                      <Hash className="w-3 h-3" />
                      {tag}
                      <X 
                        className="w-3 h-3 cursor-pointer" 
                        onClick={() => handleRemoveTag(tag)}
                      />
                    </Badge>
                  ))}
                </div>
                <div className="flex gap-2">
                  <Input
                    id="tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Add tags (press Enter)..."
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleAddTag}
                    disabled={!tagInput.trim()}
                  >
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
                {availableTags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {availableTags
                      .filter(t => !tags.includes(t.tag_name.toLowerCase()))
                      .slice(0, 10)
                      .map((tag) => (
                        <Badge
                          key={tag.tag_name}
                          variant="outline"
                          className="cursor-pointer"
                          onClick={() => {
                            if (!tags.includes(tag.tag_name.toLowerCase())) {
                              setTags([...tags, tag.tag_name.toLowerCase()]);
                            }
                          }}
                        >
                          <Hash className="w-3 h-3 mr-1" />
                          {tag.tag_name}
                        </Badge>
                      ))}
                  </div>
                )}
              </div>
              {isOwner && (
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="private">Private Note</Label>
                    <p className="text-sm text-muted-foreground">
                      Only you and collaborators can see this note
                    </p>
                  </div>
                  <Switch
                    id="private"
                    checked={isPrivate}
                    onCheckedChange={setIsPrivate}
                  />
                </div>
              )}
            </>
          ) : (
            <>
              <div className="prose prose-sm max-w-none">
                {note.content ? (
                  <div className="min-h-[200px]">
                    <RichTextEditor
                      content={note.content}
                      onChange={() => {}}
                      editable={false}
                    />
                  </div>
                ) : (
                  <div className="text-muted-foreground italic min-h-[200px] flex items-center justify-center">
                    No content
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {note.is_private && (
                  <Badge variant="secondary">
                    <Lock className="w-3 h-3 mr-1" />
                    Private
                  </Badge>
                )}
                {note.access_type === 'collaborator' && (
                  <Badge variant="outline">
                    <Users className="w-3 h-3 mr-1" />
                    Collaborator
                  </Badge>
                )}
                {note.access_type === 'shared' && (
                  <Badge variant="outline">
                    <Share2 className="w-3 h-3 mr-1" />
                    Shared
                  </Badge>
                )}
                {note.project_id && projects.find(p => p.id === note.project_id) && (
                  <Badge variant="outline">
                    <FileText className="w-3 h-3 mr-1" />
                    {projects.find(p => p.id === note.project_id)?.name}
                  </Badge>
                )}
                {note.tags && note.tags.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap">
                    {note.tags.map((tag) => (
                      <Badge key={tag} variant="outline">
                        <Hash className="w-3 h-3 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {isOwner && (
                <div className="space-y-4 border-t pt-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-semibold mb-1">Collaborators</h3>
                      <p className="text-xs text-muted-foreground">
                        Users who can edit this note
                      </p>
                    </div>
                    <Popover 
                      open={showUserSearch} 
                      onOpenChange={(open) => {
                        setShowUserSearch(open);
                        if (open) {
                          // Load all users when popover opens
                          setUserSearchQuery('');
                          handleSearchUsers('');
                        } else {
                          setUserSearchQuery('');
                          setSearchResults([]);
                        }
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Plus className="w-4 h-4 mr-2" />
                          Add Collaborator
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-0" align="end">
                        <Command shouldFilter={false}>
                          <CommandInput
                            placeholder="Search users..."
                            value={userSearchQuery}
                            onValueChange={(value) => {
                              setUserSearchQuery(value);
                              handleSearchUsers(value);
                            }}
                          />
                          <CommandList>
                            {searching && (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                Searching...
                              </div>
                            )}
                            {!searching && searchResults.length === 0 && userSearchQuery && (
                              <CommandEmpty>No users found</CommandEmpty>
                            )}
                            {!searching && searchResults.length === 0 && !userSearchQuery && (
                              <CommandEmpty>No users available</CommandEmpty>
                            )}
                            <CommandGroup>
                              {searchResults.map((user) => (
                                <CommandItem
                                  key={user.id}
                                  onSelect={() => handleAddCollaborator(user.id)}
                                  className="cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-1">
                                    <Avatar className="w-6 h-6">
                                      <AvatarImage src={user.avatar} />
                                      <AvatarFallback>
                                        {user.name?.charAt(0) || user.email?.charAt(0)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                      <div className="text-sm font-medium truncate">{user.name}</div>
                                      <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  {note.collaborators && note.collaborators.length > 0 ? (
                    <div className="space-y-2">
                      {note.collaborators.map((collab) => (
                        <div
                          key={collab.id}
                          className="flex items-center justify-between p-2 rounded-lg border"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={collab.avatar} />
                              <AvatarFallback>
                                {collab.name?.charAt(0) || collab.email?.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">{collab.name || collab.email}</div>
                              <div className="text-xs text-muted-foreground truncate">{collab.email}</div>
                            </div>
                            {collab.can_edit && (
                              <Badge variant="outline" className="text-xs">
                                Can edit
                              </Badge>
                            )}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => handleRemoveCollaborator(collab.user_id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No collaborators yet</p>
                  )}

                  <div className="flex items-center justify-between border-t pt-4">
                    <div>
                      <h3 className="text-sm font-semibold mb-1">Shared With</h3>
                      <p className="text-xs text-muted-foreground">
                        Users who can view this note (read-only)
                      </p>
                    </div>
                    <Popover 
                      onOpenChange={(open) => {
                        if (open) {
                          // Load all users when popover opens
                          setUserSearchQuery('');
                          handleSearchUsers('');
                        } else {
                          setUserSearchQuery('');
                          setSearchResults([]);
                        }
                      }}
                    >
                      <PopoverTrigger asChild>
                        <Button variant="outline" size="sm">
                          <Share2 className="w-4 h-4 mr-2" />
                          Share
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-80 p-0" align="end">
                        <Command shouldFilter={false}>
                          <CommandInput
                            placeholder="Search users..."
                            value={userSearchQuery}
                            onValueChange={(value) => {
                              setUserSearchQuery(value);
                              handleSearchUsers(value);
                            }}
                          />
                          <CommandList>
                            {searching && (
                              <div className="p-4 text-center text-sm text-muted-foreground">
                                Searching...
                              </div>
                            )}
                            {!searching && searchResults.length === 0 && userSearchQuery && (
                              <CommandEmpty>No users found</CommandEmpty>
                            )}
                            {!searching && searchResults.length === 0 && !userSearchQuery && (
                              <CommandEmpty>No users available</CommandEmpty>
                            )}
                            <CommandGroup>
                              {searchResults.map((user) => (
                                <CommandItem
                                  key={user.id}
                                  onSelect={() => handleShare(user.id)}
                                  className="cursor-pointer"
                                >
                                  <div className="flex items-center gap-2 flex-1">
                                    <Avatar className="w-6 h-6">
                                      <AvatarImage src={user.avatar} />
                                      <AvatarFallback>
                                        {user.name?.charAt(0) || user.email?.charAt(0)}
                                      </AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                      <div className="text-sm font-medium truncate">{user.name}</div>
                                      <div className="text-xs text-muted-foreground truncate">{user.email}</div>
                                    </div>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  {note.shared_with && note.shared_with.length > 0 ? (
                    <div className="space-y-2">
                      {note.shared_with.map((share) => (
                        <div
                          key={share.id}
                          className="flex items-center justify-between p-2 rounded-lg border"
                        >
                          <div className="flex items-center gap-2 flex-1 min-w-0">
                            <Avatar className="w-8 h-8">
                              <AvatarImage src={share.avatar} />
                              <AvatarFallback>
                                {share.name?.charAt(0) || share.email?.charAt(0)}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex-1 min-w-0">
                              <div className="text-sm font-medium truncate">{share.name || share.email}</div>
                              <div className="text-xs text-muted-foreground truncate">{share.email}</div>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              Read-only
                            </Badge>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-destructive hover:text-destructive"
                            onClick={() => handleUnshare(share.user_id)}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Not shared with anyone</p>
                  )}
                </div>
              )}
            </>
          )}
          </TabsContent>

          <TabsContent value="links" className="space-y-4">
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-semibold mb-2">Outgoing Links</h3>
                {links.outgoing && links.outgoing.length > 0 ? (
                  <div className="space-y-2">
                    {links.outgoing.map((link) => (
                      <div key={link.id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center gap-2">
                          <Link2 className="w-4 h-4" />
                          <span>{link.target_title}</span>
                        </div>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => api.deleteNoteLink(note.id, link.id).then(() => loadLinks())}
                          >
                            <X className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No outgoing links</p>
                )}
              </div>
              <div>
                <h3 className="text-sm font-semibold mb-2">Incoming Links</h3>
                {links.incoming && links.incoming.length > 0 ? (
                  <div className="space-y-2">
                    {links.incoming.map((link) => (
                      <div key={link.id} className="flex items-center gap-2 p-2 border rounded">
                        <Link2 className="w-4 h-4" />
                        <span>{link.source_title}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No incoming links</p>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="history" className="space-y-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Version History</h3>
                {canEdit && (
                  <Button variant="outline" size="sm" onClick={handleDuplicateNote}>
                    <Copy className="w-4 h-4 mr-2" />
                    Duplicate
                  </Button>
                )}
              </div>
              {versions.length > 0 ? (
                <div className="space-y-2 max-h-[400px] overflow-y-auto">
                  {versions.map((version) => (
                    <div key={version.id} className="p-3 border rounded">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <History className="w-4 h-4" />
                          <span className="text-sm font-medium">Version {version.version_number}</span>
                        </div>
                        {canEdit && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRestoreVersion(version.id)}
                          >
                            Restore
                          </Button>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mb-1">
                        {formatDistanceToNow(new Date(version.created_at), { addSuffix: true })} by {version.created_by_name}
                      </p>
                      {version.change_summary && (
                        <p className="text-xs text-muted-foreground">{version.change_summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No version history</p>
              )}
            </div>
          </TabsContent>

          <TabsContent value="attachments" className="space-y-4">
            <div className="space-y-4">
              {canEdit && (
                <div>
                  <Label htmlFor="attachment">Upload Attachment</Label>
                  <Input
                    id="attachment"
                    type="file"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleUploadAttachment(file);
                    }}
                    className="mt-2"
                  />
                </div>
              )}
              <div>
                <h3 className="text-sm font-semibold mb-2">Attachments</h3>
                {attachments.length > 0 ? (
                  <div className="space-y-2">
                    {attachments.map((attachment) => (
                      <div key={attachment.id} className="flex items-center justify-between p-2 border rounded">
                        <div className="flex items-center gap-2">
                          <Paperclip className="w-4 h-4" />
                          <div>
                            <p className="text-sm font-medium">{attachment.original_file_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {(attachment.file_size / 1024).toFixed(2)} KB
                            </p>
                          </div>
                        </div>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAttachment(attachment.id)}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No attachments</p>
                )}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="comments" className="space-y-4">
            <div className="space-y-4">
              <div>
                <Label htmlFor="comment">Add Comment</Label>
                <div className="flex gap-2 mt-2">
                  <Textarea
                    id="comment"
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder="Write a comment..."
                    rows={3}
                  />
                  <Button onClick={handleCreateComment} disabled={!commentInput.trim()}>
                    <Plus className="w-4 h-4" />
                  </Button>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-semibold mb-2">Comments</h3>
                {comments.length > 0 ? (
                  <div className="space-y-3 max-h-[400px] overflow-y-auto">
                    {comments.map((comment) => (
                      <div key={comment.id} className="p-3 border rounded">
                        <div className="flex items-center gap-2 mb-2">
                          <Avatar className="w-6 h-6">
                            <AvatarImage src={comment.user_avatar} />
                            <AvatarFallback>{comment.user_name?.charAt(0) || 'U'}</AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="text-sm font-medium">{comment.user_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDistanceToNow(new Date(comment.created_at), { addSuffix: true })}
                              {comment.is_edited && ' (edited)'}
                            </p>
                          </div>
                        </div>
                        <p className="text-sm">{comment.content}</p>
                        {comment.user_id === user?.id && (
                          <div className="flex gap-2 mt-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                const newContent = prompt('Edit comment:', comment.content);
                                if (newContent) {
                                  api.updateNoteComment(comment.id, newContent).then(() => loadComments());
                                }
                              }}
                            >
                              <Edit className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                api.deleteNoteComment(comment.id).then(() => loadComments());
                              }}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No comments yet</p>
                )}
              </div>
            </div>
          </TabsContent>
        </Tabs>

        <div className="space-y-4 border-t pt-4">
          {/* Categories, Reminders, and other features */}
          <Accordion type="multiple" className="w-full">
            {categories.length > 0 && (
              <AccordionItem value="category">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <Folder className="w-4 h-4" />
                    <span>Category</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category..." />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </AccordionContent>
              </AccordionItem>
            )}

            <AccordionItem value="reminders">
              <AccordionTrigger>
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4" />
                  <span>Reminders</span>
                  {reminders.length > 0 && (
                    <Badge variant="secondary">{reminders.length}</Badge>
                  )}
                </div>
              </AccordionTrigger>
              <AccordionContent>
                <div className="space-y-2">
                  {canEdit && (
                    <Button variant="outline" size="sm" onClick={handleCreateReminder}>
                      <Plus className="w-4 h-4 mr-2" />
                      Add Reminder
                    </Button>
                  )}
                  {reminders.length > 0 ? (
                    <div className="space-y-2">
                      {reminders.map((reminder) => (
                        <div key={reminder.id} className="flex items-center justify-between p-2 border rounded">
                          <div>
                            <p className="text-sm font-medium">
                              {new Date(reminder.reminder_date).toLocaleString()}
                            </p>
                            {reminder.reminder_message && (
                              <p className="text-xs text-muted-foreground">{reminder.reminder_message}</p>
                            )}
                          </div>
                          {reminder.is_completed ? (
                            <Badge variant="outline">Completed</Badge>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                api.updateNoteReminder(reminder.id, { is_completed: true }).then(() => loadReminders());
                              }}
                            >
                              <Check className="w-4 h-4" />
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No reminders</p>
                  )}
                </div>
              </AccordionContent>
            </AccordionItem>

            {isOwner && (
              <AccordionItem value="actions">
                <AccordionTrigger>
                  <div className="flex items-center gap-2">
                    <GitMerge className="w-4 h-4" />
                    <span>Actions</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <div className="space-y-2">
                    <Button variant="outline" size="sm" onClick={handleDuplicateNote} className="w-full">
                      <Copy className="w-4 h-4 mr-2" />
                      Duplicate Note
                    </Button>
                    <Button variant="outline" size="sm" onClick={handleMergeNote} className="w-full">
                      <GitMerge className="w-4 h-4 mr-2" />
                      Merge Note
                    </Button>
                  </div>
                </AccordionContent>
              </AccordionItem>
            )}
          </Accordion>
        </div>
      </DialogContent>
    </Dialog>
  );
}

