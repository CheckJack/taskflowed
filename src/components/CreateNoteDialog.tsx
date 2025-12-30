import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { RichTextEditor } from '@/components/RichTextEditor';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { X, Hash, Plus } from 'lucide-react';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

interface Project {
  id: string;
  name: string;
  color: string;
}

interface CreateNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (data: { 
    title: string; 
    content: string; 
    is_private: boolean;
    project_id?: string;
    category_id?: string;
    tags?: string[];
  }) => void;
  projects?: Project[];
}

// Wrapper component to catch RichTextEditor errors with React ErrorBoundary pattern
class EditorErrorBoundary extends React.Component<
  { children: React.ReactNode; onError: () => void },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode; onError: () => void }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error('RichTextEditor error:', error);
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

function EditorWrapper({ content, onChange, onError }: { content: string; onChange: (content: string) => void; onError: () => void }) {
  return (
    <EditorErrorBoundary onError={onError}>
      <RichTextEditor
        content={content}
        onChange={onChange}
        placeholder="Write your note content here..."
        editable={true}
        className="h-full"
      />
    </EditorErrorBoundary>
  );
}

export function CreateNoteDialog({ open, onOpenChange, onCreate, projects = [] }: CreateNoteDialogProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [isPrivate, setIsPrivate] = useState(true);
  const [selectedProject, setSelectedProject] = useState<string>('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [availableTags, setAvailableTags] = useState<Array<{ tag_name: string; count: number }>>([]);
  const [templates, setTemplates] = useState<any[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<string>('');
  const [editorError, setEditorError] = useState(false);
  const [categories, setCategories] = useState<any[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('');

  useEffect(() => {
    if (open) {
      loadTags();
      loadTemplates();
      loadCategories();
    }
  }, [open]);

  const loadCategories = async () => {
    try {
      const data = await api.getNoteCategories();
      setCategories(data || []);
    } catch (error) {
      console.error('Failed to load categories:', error);
      setCategories([]); // Set empty array on error
    }
  };

  const loadTags = async () => {
    try {
      const data = await api.getNoteTags();
      setAvailableTags(data);
    } catch (error) {
      console.error('Failed to load tags:', error);
    }
  };

  const loadTemplates = async () => {
    try {
      const data = await api.getNoteTemplates();
      setTemplates(data || []);
    } catch (error) {
      console.error('Failed to load templates:', error);
      setTemplates([]); // Set empty array on error
    }
  };

  const handleTemplateSelect = (templateId: string) => {
    const template = templates.find(t => t.id === templateId);
    if (template) {
      setTitle(template.title);
      setContent(template.content || '');
      setSelectedTemplate(templateId);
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

  const handleSubmit = () => {
    if (!title.trim()) return;

    onCreate({
      title: title.trim(),
      content: content.trim(),
      is_private: isPrivate,
      project_id: selectedProject || undefined,
      category_id: selectedCategory || undefined,
      tags: tags.length > 0 ? tags : undefined,
    });

    // Reset form
    setTitle('');
    setContent('');
    setIsPrivate(true);
    setSelectedProject('');
    setSelectedCategory('');
    setTags([]);
    setTagInput('');
    setSelectedTemplate('');
    setEditorError(false);
    onOpenChange(false);
  };

  // Reset editor error when dialog opens
  useEffect(() => {
    if (open) {
      setEditorError(false);
    }
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Create New Note</DialogTitle>
          <DialogDescription>
            Create a new note. You can share it or add collaborators later.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {templates.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="template">Template (Optional)</Label>
              <Select value={selectedTemplate} onValueChange={handleTemplateSelect}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a template..." />
                </SelectTrigger>
                <SelectContent>
                  {templates.map((template) => (
                    <SelectItem key={template.id} value={template.id}>
                      {template.name}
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
              placeholder="Enter note title..."
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && e.ctrlKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
            />
          </div>

          {projects.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="project">Project (Optional)</Label>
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

          {categories.length > 0 && (
            <div className="space-y-2">
              <Label htmlFor="category">Category (Optional)</Label>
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
            <Label htmlFor="content">Content</Label>
            <div className="h-[300px] min-h-[300px] border rounded-md overflow-hidden bg-background">
              {!editorError ? (
                <EditorWrapper
                  content={content}
                  onChange={setContent}
                  onError={() => setEditorError(true)}
                />
              ) : (
                <Textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write your note content here..."
                  className="h-full min-h-[300px] resize-none border-0"
                />
              )}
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

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label htmlFor="private">Private Note</Label>
              <p className="text-sm text-muted-foreground">
                Only you can see this note
              </p>
            </div>
            <Switch
              id="private"
              checked={isPrivate}
              onCheckedChange={setIsPrivate}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit} disabled={!title.trim()}>
            Create Note
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
