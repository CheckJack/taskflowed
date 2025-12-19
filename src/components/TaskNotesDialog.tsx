import { useState, useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useApp, Task, User } from '@/context/AppContext';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/use-toast';
import { Send, Loader2 } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface TaskNote {
  id: string;
  task_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

interface TaskNotesDialogProps {
  task: Task;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskNotesDialog({ task, open, onOpenChange }: TaskNotesDialogProps) {
  const { users, addNotification } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [showMentions, setShowMentions] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open && task.id) {
      fetchNotes();
    }
  }, [open, task.id]);

  const fetchNotes = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('task_notes')
        .select('*')
        .eq('task_id', task.id)
        .order('created_at', { ascending: true });

      if (error) throw error;
      setNotes(data || []);
    } catch (error) {
      console.error('Error fetching notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSendNote = async () => {
    if (!newNote.trim() || !user) return;

    setSending(true);
    try {
      const { data, error } = await supabase
        .from('task_notes')
        .insert({
          task_id: task.id,
          user_id: user.id,
          content: newNote.trim()
        })
        .select()
        .single();

      if (error) throw error;

      setNotes(prev => [...prev, data]);
      
      // Parse mentions and create notifications
      const mentionRegex = /@(\w+(?:\s+\w+)?)/g;
      const mentions = newNote.match(mentionRegex);
      
      if (mentions) {
        for (const mention of mentions) {
          const mentionedName = mention.substring(1).trim();
          const mentionedUser = users.find(u => 
            u.name.toLowerCase().includes(mentionedName.toLowerCase())
          );
          
          if (mentionedUser && mentionedUser.id !== user.id) {
            await addNotification({
              type: 'task-assigned',
              title: 'You were mentioned',
              message: `You were mentioned in a note on "${task.title}"`,
              userId: mentionedUser.id,
              taskId: task.id,
              read: false,
            });
          }
        }
      }

      setNewNote('');
      toast({ title: 'Note added', description: 'Your note has been added to the task.' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendNote();
    }
    
    if (e.key === '@') {
      setShowMentions(true);
      setMentionSearch('');
    }
    
    if (showMentions && e.key === 'Escape') {
      setShowMentions(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setNewNote(value);
    
    // Check for @ mentions
    const lastAtIndex = value.lastIndexOf('@');
    if (lastAtIndex !== -1) {
      const textAfterAt = value.substring(lastAtIndex + 1);
      if (!textAfterAt.includes(' ') || textAfterAt.split(' ').length <= 2) {
        setShowMentions(true);
        setMentionSearch(textAfterAt);
      } else {
        setShowMentions(false);
      }
    } else {
      setShowMentions(false);
    }
  };

  const insertMention = (selectedUser: User) => {
    const lastAtIndex = newNote.lastIndexOf('@');
    const beforeAt = newNote.substring(0, lastAtIndex);
    const newValue = `${beforeAt}@${selectedUser.name} `;
    setNewNote(newValue);
    setShowMentions(false);
    textareaRef.current?.focus();
  };

  const filteredUsers = users.filter(u => 
    u.id !== user?.id && 
    u.name.toLowerCase().includes(mentionSearch.toLowerCase())
  );

  const getUserForNote = (userId: string) => users.find(u => u.id === userId);

  // Render note content with highlighted mentions
  const renderNoteContent = (content: string) => {
    const parts = content.split(/(@\w+(?:\s+\w+)?)/g);
    return parts.map((part, index) => {
      if (part.startsWith('@')) {
        return (
          <span key={index} className="text-primary font-medium">
            {part}
          </span>
        );
      }
      return part;
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Notes - {task.title}</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col h-[400px]">
          <ScrollArea className="flex-1 pr-4">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
              </div>
            ) : notes.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                <p>No notes yet</p>
                <p className="text-sm">Add a note or @mention someone</p>
              </div>
            ) : (
              <div className="space-y-4 py-2">
                {notes.map(note => {
                  const noteUser = getUserForNote(note.user_id);
                  return (
                    <div key={note.id} className="flex gap-3">
                      <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center text-xs font-medium shrink-0">
                        {noteUser?.avatar || '??'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{noteUser?.name || 'Unknown'}</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="text-sm mt-1 whitespace-pre-wrap">
                          {renderNoteContent(note.content)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          <div className="relative pt-4 border-t mt-4">
            {showMentions && filteredUsers.length > 0 && (
              <div className="absolute bottom-full left-0 right-0 mb-2 bg-popover border border-border rounded-lg shadow-lg max-h-40 overflow-auto">
                {filteredUsers.map(u => (
                  <button
                    key={u.id}
                    onClick={() => insertMention(u)}
                    className="w-full flex items-center gap-2 px-3 py-2 hover:bg-accent text-left"
                  >
                    <div className="w-6 h-6 rounded-full bg-primary/20 flex items-center justify-center text-xs font-medium">
                      {u.avatar}
                    </div>
                    <span className="text-sm">{u.name}</span>
                  </button>
                ))}
              </div>
            )}
            
            <div className="flex gap-2">
              <Textarea
                ref={textareaRef}
                value={newNote}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="Add a note... Use @ to mention someone"
                className="min-h-[60px] resize-none"
              />
              <Button 
                onClick={handleSendNote} 
                disabled={!newNote.trim() || sending}
                size="icon"
                className="shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
