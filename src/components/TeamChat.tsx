import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { 
  MessageCircle, 
  X, 
  Send, 
  Paperclip,
  Check,
  CheckCheck,
  Loader2,
  FileIcon,
  ChevronDown,
  AtSign
} from 'lucide-react';
import { format } from 'date-fns';

interface ChatMessage {
  id: string;
  user_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  created_at: string;
  read_by: string[];
}

interface Profile {
  id: string;
  name: string;
  avatar: string | null;
}

export function TeamChat() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNewMessagesButton, setShowNewMessagesButton] = useState(false);
  const [showMentionPopover, setShowMentionPopover] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastReadMessageIdRef = useRef<string | null>(null);
  const hasScrolledToLastReadRef = useRef(false);

  const fetchProfiles = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('id, name, avatar');
    if (data) {
      const profileMap: Record<string, Profile> = {};
      data.forEach(p => { profileMap[p.id] = p; });
      setProfiles(profileMap);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) throw error;
      setMessages(data || []);
      
      if (user && data) {
        let lastReadId: string | null = null;
        let unread = 0;
        
        for (const m of data) {
          if (m.user_id !== user.id) {
            if (m.read_by?.includes(user.id)) {
              lastReadId = m.id;
            } else {
              unread++;
            }
          } else {
            lastReadId = m.id;
          }
        }
        
        lastReadMessageIdRef.current = lastReadId;
        setUnreadCount(unread);
      }
    } catch (error) {
      console.error('Error fetching messages:', error);
    } finally {
      setLoading(false);
    }
  }, [user]);

  const markAsRead = useCallback(async () => {
    if (!user || !isOpen) return;
    
    const unreadMessages = messages.filter(
      m => m.user_id !== user.id && !m.read_by?.includes(user.id)
    );

    if (unreadMessages.length === 0) return;

    // Update local state immediately to clear notification badge
    setMessages(prev => prev.map(msg => {
      if (msg.user_id !== user.id && !msg.read_by?.includes(user.id)) {
        return { ...msg, read_by: [...(msg.read_by || []), user.id] };
      }
      return msg;
    }));
    setUnreadCount(0);

    // Persist to database
    const updates = unreadMessages.map(msg => {
      const newReadBy = [...(msg.read_by || []), user.id];
      return supabase
        .from('chat_messages')
        .update({ read_by: newReadBy })
        .eq('id', msg.id);
    });

    await Promise.all(updates);
  }, [user, isOpen, messages]);

  useEffect(() => {
    fetchProfiles();
    fetchMessages();
  }, [fetchProfiles, fetchMessages]);

  useEffect(() => {
    if (isOpen && !loading && messages.length > 0 && !hasScrolledToLastReadRef.current) {
      scrollToLastRead();
      hasScrolledToLastReadRef.current = true;
    }
  }, [isOpen, loading, messages]);

  useEffect(() => {
    if (isOpen) {
      markAsRead();
    }
  }, [isOpen, markAsRead]);

  useEffect(() => {
    const channel = supabase
      .channel('chat-messages')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'chat_messages'
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newMsg = payload.new as ChatMessage;
            setMessages(prev => [...prev, newMsg]);
            
            if (!isOpen && user && newMsg.user_id !== user.id) {
              setUnreadCount(prev => prev + 1);
            }
            
            if (isOpen) {
              if (scrollRef.current) {
                const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
                const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
                
                if (isNearBottom) {
                  scrollToBottom();
                } else if (newMsg.user_id !== user?.id) {
                  setShowNewMessagesButton(true);
                }
              }
              
              if (user && newMsg.user_id !== user.id) {
                supabase
                  .from('chat_messages')
                  .update({ read_by: [...(newMsg.read_by || []), user.id] })
                  .eq('id', newMsg.id);
              }
            }
          } else if (payload.eventType === 'UPDATE') {
            setMessages(prev => 
              prev.map(m => m.id === payload.new.id ? payload.new as ChatMessage : m)
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [isOpen, user]);

  const scrollToLastRead = () => {
    setTimeout(() => {
      if (!scrollRef.current || !lastReadMessageIdRef.current) {
        scrollToBottom();
        return;
      }
      
      const lastReadElement = document.getElementById(`msg-${lastReadMessageIdRef.current}`);
      if (lastReadElement) {
        lastReadElement.scrollIntoView({ behavior: 'auto', block: 'end' });
        
        const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
        if (scrollHeight - scrollTop - clientHeight > 50) {
          setShowNewMessagesButton(true);
        }
      } else {
        scrollToBottom();
      }
    }, 100);
  };

  const scrollToBottom = () => {
    setTimeout(() => {
      if (scrollRef.current) {
        scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        setShowNewMessagesButton(false);
      }
    }, 100);
  };

  const handleScroll = () => {
    if (!scrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
    const isNearBottom = scrollHeight - scrollTop - clientHeight < 50;
    
    if (isNearBottom) {
      setShowNewMessagesButton(false);
    }
  };

  const handleSend = async () => {
    if (!newMessage.trim() || !user) return;

    setSending(true);
    try {
      const { error } = await supabase.from('chat_messages').insert({
        user_id: user.id,
        content: newMessage.trim(),
        read_by: [user.id]
      });

      if (error) throw error;

      // Log activity
      await supabase.from('activity_logs').insert({
        user_id: user.id,
        action: 'sent',
        entity_type: 'message',
        entity_name: 'chat message'
      });

      setNewMessage('');
      scrollToBottom();
    } catch (error) {
      console.error('Error sending message:', error);
      toast({
        title: "Error",
        description: "Failed to send message",
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !user) return;

    setUploading(true);
    try {
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from('chat-media')
        .upload(fileName, file);

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('chat-media')
        .getPublicUrl(fileName);

      const { error: insertError } = await supabase.from('chat_messages').insert({
        user_id: user.id,
        media_url: publicUrl,
        media_type: file.type,
        read_by: [user.id]
      });

      if (insertError) throw insertError;
      scrollToBottom();
    } catch (error) {
      console.error('Error uploading file:', error);
      toast({
        title: "Error",
        description: "Failed to upload file",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setNewMessage(value);
    
    const lastAtIndex = value.lastIndexOf('@');
    if (lastAtIndex !== -1) {
      const textAfterAt = value.slice(lastAtIndex + 1);
      const hasSpaceAfter = textAfterAt.includes(' ');
      
      if (!hasSpaceAfter) {
        setMentionSearch(textAfterAt.toLowerCase());
        setShowMentionPopover(true);
        return;
      }
    }
    setShowMentionPopover(false);
  };

  const insertMention = (profile: Profile) => {
    const lastAtIndex = newMessage.lastIndexOf('@');
    if (lastAtIndex !== -1) {
      const newText = newMessage.slice(0, lastAtIndex) + `@${profile.name} `;
      setNewMessage(newText);
    }
    setShowMentionPopover(false);
    inputRef.current?.focus();
  };

  const filteredProfiles = useMemo(() => {
    return Object.values(profiles).filter(p => 
      p.id !== user?.id && 
      p.name.toLowerCase().includes(mentionSearch)
    );
  }, [profiles, mentionSearch, user?.id]);

  const getReadStatus = (msg: ChatMessage) => {
    if (msg.user_id !== user?.id) return null;
    
    const otherReaders = (msg.read_by || []).filter(id => id !== user?.id);
    const otherProfiles = Object.values(profiles).filter(p => p.id !== user?.id);
    
    if (otherReaders.length === 0) {
      return (
        <div className="flex items-center gap-1" title="Sent">
          <Check className="w-3 h-3 text-muted-foreground" />
        </div>
      );
    }
    
    const readByNames = otherReaders
      .map(id => profiles[id]?.name)
      .filter(Boolean)
      .join(', ');
    
    const allRead = otherProfiles.length > 0 && otherReaders.length >= otherProfiles.length;
    
    return (
      <div 
        className="flex items-center gap-1" 
        title={`Read by: ${readByNames || 'Unknown'}`}
      >
        <CheckCheck className={`w-3 h-3 ${allRead ? 'text-primary' : 'text-muted-foreground'}`} />
      </div>
    );
  };

  const getUserColor = (userId: string) => {
    const colors = [
      'bg-rose-500', 'bg-emerald-500', 'bg-blue-500', 'bg-amber-500',
      'bg-purple-500', 'bg-cyan-500', 'bg-pink-500', 'bg-indigo-500'
    ];
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
      hash = userId.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  };

  const renderMessageContent = (content: string | null) => {
    if (!content) return null;
    
    const mentionRegex = /@(\w+(?:\s+\w+)?)/g;
    const parts = content.split(mentionRegex);
    
    return (
      <p className="text-sm break-words">
        {parts.map((part, index) => {
          const isMention = index % 2 === 1;
          if (isMention) {
            const mentionedProfile = Object.values(profiles).find(
              p => p.name.toLowerCase() === part.toLowerCase()
            );
            if (mentionedProfile) {
              return (
                <span 
                  key={index} 
                  className="bg-primary/20 text-primary font-medium px-1 rounded"
                >
                  @{part}
                </span>
              );
            }
          }
          return <span key={index}>{part}</span>;
        })}
      </p>
    );
  };

  const handleChatOpen = () => {
    hasScrolledToLastReadRef.current = false;
    setIsOpen(true);
  };

  return (
    <>
      <motion.button
        className="fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-50 w-12 h-12 sm:w-14 sm:h-14 rounded-full bg-primary text-primary-foreground shadow-lg flex items-center justify-center hover:bg-primary/90 transition-colors"
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={handleChatOpen}
      >
        <MessageCircle className="w-5 h-5 sm:w-6 sm:h-6" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground text-xs rounded-full flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </motion.button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="fixed inset-4 sm:inset-auto sm:bottom-6 sm:right-6 z-50 sm:w-96 sm:h-[500px] bg-card border border-border rounded-xl shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between p-3 sm:p-4 border-b border-border bg-secondary/30">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
                <h3 className="font-semibold text-sm sm:text-base text-foreground">Team Chat</h3>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => setIsOpen(false)}>
                <X className="w-4 h-4" />
              </Button>
            </div>

            <div 
              className="flex-1 overflow-y-auto p-4 relative" 
              ref={scrollRef}
              onScroll={handleScroll}
            >
              {loading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                </div>
              ) : messages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
                  <MessageCircle className="w-12 h-12 mb-2 opacity-50" />
                  <p>No messages yet</p>
                  <p className="text-sm">Start the conversation!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((msg) => {
                    const profile = profiles[msg.user_id];
                    const isOwn = msg.user_id === user?.id;

                    return (
                      <div
                        key={msg.id}
                        id={`msg-${msg.id}`}
                        className={`flex gap-2 ${isOwn ? 'flex-row-reverse' : ''}`}
                      >
                        <Avatar className={`w-8 h-8 shrink-0 ${getUserColor(msg.user_id)}`}>
                          <AvatarFallback className="text-xs text-white bg-transparent">
                            {profile?.avatar || profile?.name?.slice(0, 2).toUpperCase() || '??'}
                          </AvatarFallback>
                        </Avatar>
                        <div className={`max-w-[70%] ${isOwn ? 'items-end' : 'items-start'}`}>
                          <div className={`flex items-center gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
                            <span className="text-xs font-medium text-foreground">
                              {profile?.name || 'Unknown'}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(msg.created_at), 'HH:mm')}
                            </span>
                          </div>
                          <div
                            className={`rounded-lg p-3 ${
                              isOwn
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-secondary text-foreground'
                            }`}
                          >
                            {renderMessageContent(msg.content)}
                            {msg.media_url && (
                              <div className="mt-2">
                                {msg.media_type?.startsWith('image/') ? (
                                  <img
                                    src={msg.media_url}
                                    alt="Shared image"
                                    className="rounded-md max-w-full max-h-48 cursor-pointer"
                                    onClick={() => window.open(msg.media_url!, '_blank')}
                                  />
                                ) : msg.media_type?.startsWith('video/') ? (
                                  <video
                                    src={msg.media_url}
                                    controls
                                    className="rounded-md max-w-full max-h-48"
                                  />
                                ) : (
                                  <a
                                    href={msg.media_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-2 text-sm underline"
                                  >
                                    <FileIcon className="w-4 h-4" />
                                    View File
                                  </a>
                                )}
                              </div>
                            )}
                          </div>
                          <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                            {getReadStatus(msg)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <AnimatePresence>
              {showNewMessagesButton && (
                <motion.button
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  onClick={scrollToBottom}
                  className="absolute bottom-20 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground px-3 py-1.5 rounded-full shadow-lg flex items-center gap-1 text-sm font-medium hover:bg-primary/90 transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                  New messages
                </motion.button>
              )}
            </AnimatePresence>

            <div className="p-2 sm:p-3 border-t border-border bg-secondary/20 relative">
              <AnimatePresence>
                {showMentionPopover && filteredProfiles.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10 }}
                    className="absolute bottom-full left-2 right-2 sm:left-3 sm:right-3 mb-2 bg-popover border border-border rounded-lg shadow-lg overflow-hidden"
                  >
                    <div className="p-1 max-h-32 overflow-y-auto">
                      {filteredProfiles.map(profile => (
                        <button
                          key={profile.id}
                          onClick={() => insertMention(profile)}
                          className="w-full flex items-center gap-2 px-3 py-2 hover:bg-accent rounded-md text-left"
                        >
                          <Avatar className={`w-6 h-6 ${getUserColor(profile.id)}`}>
                            <AvatarFallback className="text-xs text-white bg-transparent">
                              {profile.name.slice(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-sm font-medium">{profile.name}</span>
                        </button>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="flex items-center gap-1 sm:gap-2">
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*,video/*,.pdf,.doc,.docx"
                  onChange={handleFileUpload}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  {uploading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Paperclip className="w-4 h-4" />
                  )}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0 hidden xs:flex"
                  onClick={() => {
                    setNewMessage(prev => prev + '@');
                    setShowMentionPopover(true);
                    setMentionSearch('');
                    inputRef.current?.focus();
                  }}
                >
                  <AtSign className="w-4 h-4" />
                </Button>
                <Textarea
                  ref={inputRef}
                  value={newMessage}
                  onChange={handleInputChange}
                  placeholder="Type a message..."
                  className="flex-1 min-h-[36px] sm:min-h-[40px] max-h-[100px] sm:max-h-[120px] resize-none text-sm"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && e.shiftKey && !showMentionPopover) {
                      e.preventDefault();
                      handleSend();
                    }
                    if (e.key === 'Escape') {
                      setShowMentionPopover(false);
                    }
                  }}
                  disabled={sending}
                />
                <Button
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9 shrink-0"
                  onClick={handleSend}
                  disabled={!newMessage.trim() || sending}
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
