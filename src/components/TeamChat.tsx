import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '@/lib/api';
import { getSocket, connectSocket, disconnectSocket } from '@/lib/socket';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { useToast } from '@/hooks/use-toast';
import { playMessageSound, shouldPlaySound } from '@/lib/sound';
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
  AtSign,
  Trash2,
  Edit2,
  Pin,
  Forward,
  Reply,
  Search,
  Download,
  Settings,
  Smile,
  MoreVertical,
  Hash,
  Users,
  MessageSquare
} from 'lucide-react';
import { format } from 'date-fns';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

interface ChatMessage {
  id: string;
  user_id: string;
  content: string | null;
  media_url: string | null;
  media_type: string | null;
  created_at: string;
  read_by: string[];
  edited_at?: string | null;
  is_edited?: boolean;
  reactions?: Record<string, string[]>;
  parent_message_id?: string | null;
  thread_id?: string | null;
  is_pinned?: boolean;
  pinned_at?: string | null;
  pinned_by?: string | null;
  forwarded_from_id?: string | null;
  is_forwarded?: boolean;
  channel_id?: string | null;
  recipient_id?: string | null;
}

interface Profile {
  id: string;
  name: string;
  avatar: string | null;
}

interface ChatChannel {
  id: string;
  name: string;
  description?: string;
  type: 'public' | 'private' | 'direct';
  created_by: string;
  message_count?: number;
  is_member?: boolean;
}

interface UserPresence {
  user_id: string;
  status: 'online' | 'offline' | 'away' | 'busy';
  last_seen: string;
  name?: string;
  avatar?: string | null;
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
  const [deleting, setDeleting] = useState(false);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<ChatMessage[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<string | null>(null);
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [showChannels, setShowChannels] = useState(false);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());
  const [presence, setPresence] = useState<Record<string, UserPresence>>({});
  const [showThread, setShowThread] = useState<string | null>(null);
  const [threadMessages, setThreadMessages] = useState<ChatMessage[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [notificationPrefs, setNotificationPrefs] = useState({
    enabled: true,
    sound_enabled: true,
    desktop_enabled: true,
    email_enabled: false,
    mention_only: false,
  });
  const [showReactions, setShowReactions] = useState<string | null>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastReadMessageIdRef = useRef<string | null>(null);
  const hasScrolledToLastReadRef = useRef(false);
  const soundEnabledRef = useRef(notificationPrefs.sound_enabled);

  const fetchProfiles = useCallback(async () => {
    try {
      const data = await api.getProfiles();
      if (data) {
        const profileMap: Record<string, Profile> = {};
        data.forEach((p: any) => { 
          profileMap[p.id] = { id: p.id, name: p.name, avatar: p.avatar }; 
        });
        setProfiles(profileMap);
      }
    } catch (error) {
      console.error('Error fetching profiles:', error);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    try {
      const data = await api.getChatMessages({
        channel_id: selectedChannel || undefined,
        thread_id: showThread || undefined,
      });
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
  }, [user, selectedChannel, showThread]);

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
    try {
      const messageIds = unreadMessages.map(msg => msg.id);
      await api.markChatMessagesRead(messageIds);
    } catch (error) {
      console.error('Error marking messages as read:', error);
      // Re-fetch messages to get correct state if update failed
      fetchMessages();
    }
  }, [user, isOpen, messages, fetchMessages]);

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
    if (isOpen && !loading && messages.length > 0) {
      // Mark messages as read when chat is opened and messages are loaded
      // Also mark as read when new messages arrive while chat is open
      markAsRead();
    }
  }, [isOpen, loading, messages, markAsRead]);

  useEffect(() => {
    if (!user) return;

    // Connect socket if not connected
    const token = localStorage.getItem('auth_token');
    if (token) {
      const socket = connectSocket(token);
      
      // Join chat room
      socket.emit('join:chat');
      
      // Join channel if selected
      if (selectedChannel) {
        socket.emit('join:chat-channel', selectedChannel);
      }

      // Listen for new messages
      socket.on('chat:message', (newMsg: ChatMessage) => {
        setMessages(prev => {
          // Check if message already exists
          if (prev.find(m => m.id === newMsg.id)) {
            return prev;
          }
          return [...prev, newMsg];
        });
        
        // Play message sound if it's not from current user
        if (user && newMsg.user_id !== user.id) {
          // Only play sound if sound is enabled in preferences
          if (soundEnabledRef.current && shouldPlaySound(true)) {
            playMessageSound();
          }
        }
        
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
          
          // Mark as read if chat is open
          if (user && newMsg.user_id !== user.id) {
            api.markChatMessagesRead([newMsg.id]).catch(err => {
              console.error('Error marking new message as read:', err);
            });
          }
        }
      });

      // Listen for messages marked as read
      socket.on('chat:messages-read', (data: { user_id: string; message_ids: string[] }) => {
        if (data.user_id !== user.id) {
          setMessages(prev => prev.map(msg => {
            if (data.message_ids.includes(msg.id) && !msg.read_by?.includes(data.user_id)) {
              return { ...msg, read_by: [...(msg.read_by || []), data.user_id] };
            }
            return msg;
          }));
        }
      });

      // Listen for messages deleted
      socket.on('chat:messages-deleted', () => {
        setMessages([]);
        setUnreadCount(0);
        lastReadMessageIdRef.current = null;
      });

      return () => {
        socket.emit('leave:chat');
        if (selectedChannel) {
          socket.emit('leave:chat-channel', selectedChannel);
        }
        socket.off('chat:message');
        socket.off('chat:messages-read');
        socket.off('chat:messages-deleted');
      };
    }
  }, [isOpen, user, selectedChannel]);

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
      // Extract parent message ID if replying
      const parentMatch = newMessage.match(/@(\w+(?:\s+\w+)?)\s/);
      const parentMessage = parentMatch 
        ? messages.find(m => profiles[m.user_id]?.name === parentMatch[1])
        : null;

      await api.createChatMessage({
        content: newMessage.trim(),
        channel_id: selectedChannel || undefined,
        parent_message_id: parentMessage?.id || undefined,
      });

      setNewMessage('');
      handleTypingStop();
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
      const formData = new FormData();
      formData.append('file', file);

      const token = localStorage.getItem('auth_token');
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const headers: HeadersInit = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const response = await fetch(`${API_URL}/chat-messages/upload`, {
        method: 'POST',
        headers,
        body: formData,
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({ error: 'Unknown error' }));
        throw new Error(error.error || `HTTP error! status: ${response.status}`);
      }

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
                  className="bg-blue-500/30 dark:bg-blue-400/30 text-blue-700 dark:text-blue-300 font-medium px-1.5 py-0.5 rounded border border-blue-400/50 dark:border-blue-500/50"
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

  const deleteAllMessages = async () => {
    if (!user) return;
    
    const confirmed = window.confirm('Are you sure you want to delete all messages? This action cannot be undone.');
    if (!confirmed) return;

    setDeleting(true);
    try {
      await api.deleteAllChatMessages();

      setMessages([]);
      setUnreadCount(0);
      lastReadMessageIdRef.current = null;
      
      toast({
        title: "Success",
        description: "All messages have been deleted",
      });
    } catch (error) {
      console.error('Error deleting messages:', error);
      toast({
        title: "Error",
        description: "Failed to delete messages",
        variant: "destructive",
      });
    } finally {
      setDeleting(false);
    }
  };

  // Message editing
  const handleEditMessage = async (messageId: string, newContent: string) => {
    try {
      await api.editChatMessage(messageId, newContent);
      setMessages(prev => prev.map(msg => 
        msg.id === messageId 
          ? { ...msg, content: newContent, is_edited: true, edited_at: new Date().toISOString() }
          : msg
      ));
      setEditingMessageId(null);
      toast({ title: "Message edited", description: "Your message has been updated" });
    } catch (error) {
      console.error('Error editing message:', error);
      toast({ title: "Error", description: "Failed to edit message", variant: "destructive" });
    }
  };

  // Message reactions
  const handleAddReaction = async (messageId: string, emoji: string) => {
    try {
      await api.addReaction(messageId, emoji);
      // Update will come via socket
    } catch (error) {
      console.error('Error adding reaction:', error);
    }
  };

  // Message pinning
  const handlePinMessage = async (messageId: string, isPinned: boolean) => {
    try {
      await api.pinMessage(messageId, isPinned);
      // Update will come via socket
    } catch (error) {
      console.error('Error pinning message:', error);
    }
  };

  // Message forwarding
  const handleForwardMessage = async (message: ChatMessage) => {
    try {
      await api.createChatMessage({
        content: message.content,
        media_url: message.media_url,
        media_type: message.media_type,
        forwarded_from_id: message.id,
        channel_id: selectedChannel || undefined,
      });
      toast({ title: "Message forwarded", description: "Message has been forwarded" });
    } catch (error) {
      console.error('Error forwarding message:', error);
      toast({ title: "Error", description: "Failed to forward message", variant: "destructive" });
    }
  };

  // Message threading/reply
  const handleReplyToMessage = (message: ChatMessage) => {
    setNewMessage(`@${profiles[message.user_id]?.name || 'User'} `);
    inputRef.current?.focus();
  };

  // Search messages
  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults([]);
      return;
    }
    try {
      const results = await api.searchChatMessages(searchQuery, selectedChannel || undefined);
      setSearchResults(results);
    } catch (error) {
      console.error('Error searching messages:', error);
    }
  };

  // Load thread replies
  const loadThreadReplies = async (messageId: string) => {
    try {
      const replies = await api.getThreadReplies(messageId);
      setThreadMessages(replies);
      setShowThread(messageId);
    } catch (error) {
      console.error('Error loading thread:', error);
    }
  };

  // Typing indicators
  const handleTypingStart = () => {
    const socket = getSocket();
    if (socket) {
      socket.emit('chat:typing-start', { channel_id: selectedChannel || undefined });
    }
  };

  const handleTypingStop = () => {
    const socket = getSocket();
    if (socket) {
      socket.emit('chat:typing-stop', { channel_id: selectedChannel || undefined });
    }
  };

  const handleInputChangeWithTyping = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    handleInputChange(e);
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Start typing indicator
    if (e.target.value.trim()) {
      handleTypingStart();
    }

    // Stop typing indicator after 2 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      handleTypingStop();
    }, 2000);
  };

  // Export chat history
  const handleExportHistory = async (format: 'json' | 'csv' = 'json') => {
    try {
      const data = await api.exportChatHistory(selectedChannel || undefined, format);
      if (format === 'json') {
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `chat-history-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // CSV is handled by the backend
        const blob = new Blob([data as any], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `chat-history-${Date.now()}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      }
      toast({ title: "Export successful", description: "Chat history has been exported" });
    } catch (error) {
      console.error('Error exporting history:', error);
      toast({ title: "Error", description: "Failed to export chat history", variant: "destructive" });
    }
  };

  // Load channels
  const fetchChannels = useCallback(async () => {
    try {
      const data = await api.getChatChannels();
      setChannels(data || []);
      if (data && data.length > 0 && !selectedChannel) {
        const defaultChannel = data.find(c => c.name === 'General') || data[0];
        setSelectedChannel(defaultChannel.id);
      }
    } catch (error) {
      console.error('Error fetching channels:', error);
    }
  }, [selectedChannel]);

  // Refetch messages when channel changes
  useEffect(() => {
    if (selectedChannel && isOpen) {
      fetchMessages();
      const socket = getSocket();
      if (socket) {
        socket.emit('join:chat-channel', selectedChannel);
      }
    }
  }, [selectedChannel, isOpen, fetchMessages]);

  // Load presence
  const fetchPresence = useCallback(async () => {
    try {
      const data = await api.getChatPresence();
      const presenceMap: Record<string, UserPresence> = {};
      data.forEach((p: UserPresence) => {
        presenceMap[p.user_id] = p;
      });
      setPresence(presenceMap);
    } catch (error) {
      console.error('Error fetching presence:', error);
    }
  }, []);

  // Load notification preferences
  const fetchNotificationPrefs = useCallback(async () => {
    try {
      const data = await api.getChatNotificationPreferences();
      setNotificationPrefs(data);
      // Update ref to reflect current preference
      soundEnabledRef.current = data.sound_enabled ?? true;
    } catch (error) {
      console.error('Error fetching notification preferences:', error);
    }
  }, []);

  // Update notification preferences
  const updateNotificationPrefs = async (updates: Partial<typeof notificationPrefs>) => {
    try {
      await api.updateChatNotificationPreferences(updates);
      setNotificationPrefs(prev => {
        const updated = { ...prev, ...updates };
        // Update ref to reflect current preference
        if (updates.sound_enabled !== undefined) {
          soundEnabledRef.current = updates.sound_enabled;
        }
        return updated;
      });
      toast({ title: "Preferences updated", description: "Notification preferences have been saved" });
    } catch (error) {
      console.error('Error updating preferences:', error);
      toast({ title: "Error", description: "Failed to update preferences", variant: "destructive" });
    }
  };

  // Update presence on mount and periodically
  useEffect(() => {
    if (user) {
      api.updatePresence('online').catch(console.error);
      fetchPresence();
      
      const interval = setInterval(() => {
        fetchPresence();
      }, 30000); // Update every 30 seconds

      return () => {
        clearInterval(interval);
        api.updatePresence('offline').catch(console.error);
      };
    }
  }, [user, fetchPresence]);

  // Load channels and preferences on mount
  useEffect(() => {
    if (isOpen) {
      fetchChannels();
      fetchNotificationPrefs();
    }
  }, [isOpen, fetchChannels, fetchNotificationPrefs]);

  // Listen for socket events for new features
  useEffect(() => {
    if (!user || !isOpen) return;

    const socket = getSocket();
    if (!socket) return;

    socket.on('chat:message-updated', (updatedMessage: ChatMessage) => {
      setMessages(prev => prev.map(msg => 
        msg.id === updatedMessage.id ? updatedMessage : msg
      ));
    });

    socket.on('chat:message-reaction', (data: { message_id: string; reactions: Record<string, string[]> }) => {
      setMessages(prev => prev.map(msg => 
        msg.id === data.message_id ? { ...msg, reactions: data.reactions } : msg
      ));
    });

    socket.on('chat:message-pinned', (pinnedMessage: ChatMessage) => {
      setMessages(prev => prev.map(msg => 
        msg.id === pinnedMessage.id ? pinnedMessage : msg
      ));
    });

    socket.on('chat:typing', (data: { user_id: string; typing: boolean }) => {
      setTypingUsers(prev => {
        const newSet = new Set(prev);
        if (data.typing) {
          newSet.add(data.user_id);
        } else {
          newSet.delete(data.user_id);
        }
        return newSet;
      });
    });

    socket.on('chat:presence-updated', (presenceData: UserPresence) => {
      setPresence(prev => ({ ...prev, [presenceData.user_id]: presenceData }));
    });

    return () => {
      socket.off('chat:message-updated');
      socket.off('chat:message-reaction');
      socket.off('chat:message-pinned');
      socket.off('chat:typing');
      socket.off('chat:presence-updated');
    };
  }, [user, isOpen]);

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
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 text-primary shrink-0" />
                {showChannels ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" className="h-auto p-1">
                        <Hash className="w-4 h-4 mr-1" />
                        <span className="text-sm font-semibold truncate">
                          {channels.find(c => c.id === selectedChannel)?.name || 'General'}
                        </span>
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      {channels.map(channel => (
                        <DropdownMenuItem
                          key={channel.id}
                          onClick={() => {
                            setSelectedChannel(channel.id);
                            fetchMessages();
                          }}
                        >
                          <Hash className="w-4 h-4 mr-2" />
                          {channel.name}
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : (
                  <h3 className="font-semibold text-sm sm:text-base text-foreground truncate">Team Chat</h3>
                )}
              </div>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9"
                  onClick={() => setShowSearch(!showSearch)}
                  title="Search messages"
                >
                  <Search className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 sm:h-9 sm:w-9"
                  onClick={() => setShowChannels(!showChannels)}
                  title="Channels"
                >
                  <Hash className="w-4 h-4" />
                </Button>
                {messages.length > 0 && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9">
                        <MoreVertical className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onClick={() => handleExportHistory('json')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export as JSON
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => handleExportHistory('csv')}>
                        <Download className="w-4 h-4 mr-2" />
                        Export as CSV
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => setShowSettings(true)}>
                        <Settings className="w-4 h-4 mr-2" />
                        Settings
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={deleteAllMessages} className="text-destructive">
                        <Trash2 className="w-4 h-4 mr-2" />
                        Delete All
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                <Button variant="ghost" size="icon" className="h-8 w-8 sm:h-9 sm:w-9" onClick={() => setIsOpen(false)}>
                  <X className="w-4 h-4" />
                </Button>
              </div>
            </div>
            {showSearch && (
              <div className="p-2 border-b border-border">
                <div className="flex gap-2">
                  <Input
                    placeholder="Search messages..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim()) {
                        handleSearch();
                      } else {
                        setSearchResults([]);
                      }
                    }}
                    className="flex-1"
                  />
                  <Button variant="ghost" size="icon" onClick={() => setShowSearch(false)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
                {searchResults.length > 0 && (
                  <div className="mt-2 max-h-40 overflow-y-auto">
                    {searchResults.map(msg => (
                      <div
                        key={msg.id}
                        className="p-2 hover:bg-secondary rounded cursor-pointer text-sm"
                        onClick={() => {
                          document.getElementById(`msg-${msg.id}`)?.scrollIntoView({ behavior: 'smooth' });
                          setShowSearch(false);
                        }}
                      >
                        <div className="font-medium">{profiles[msg.user_id]?.name}</div>
                        <div className="text-muted-foreground truncate">{msg.content}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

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
                    const userPresence = presence[msg.user_id];
                    const isOnline = userPresence?.status === 'online';

                    return (
                      <div
                        key={msg.id}
                        id={`msg-${msg.id}`}
                        className={`flex gap-2 group ${isOwn ? 'flex-row-reverse' : ''} ${msg.is_pinned ? 'bg-yellow-500/10 dark:bg-yellow-500/5 p-2 rounded-lg' : ''}`}
                      >
                        <div className="relative">
                          <Avatar className={`w-8 h-8 shrink-0 ${getUserColor(msg.user_id)}`}>
                            <AvatarFallback className="text-xs text-white bg-transparent">
                              {profile?.avatar || profile?.name?.slice(0, 2).toUpperCase() || '??'}
                            </AvatarFallback>
                          </Avatar>
                          {isOnline && (
                            <div className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-background rounded-full" />
                          )}
                        </div>
                        <div className={`max-w-[70%] flex-1 ${isOwn ? 'items-end' : 'items-start'}`}>
                          <div className={`flex items-center gap-2 mb-1 ${isOwn ? 'flex-row-reverse' : ''}`}>
                            <span className="text-xs font-medium text-foreground">
                              {profile?.name || 'Unknown'}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {format(new Date(msg.created_at), 'HH:mm')}
                              {msg.is_edited && (
                                <span className="ml-1 italic">(edited)</span>
                              )}
                            </span>
                            {msg.is_pinned && (
                              <Pin className="w-3 h-3 text-yellow-500" />
                            )}
                          </div>
                          {msg.parent_message_id && (
                            <div className="text-xs text-muted-foreground mb-1 italic">
                              Replying to {profiles[messages.find(m => m.id === msg.parent_message_id)?.user_id || '']?.name || 'message'}
                            </div>
                          )}
                          {msg.is_forwarded && (
                            <div className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                              <Forward className="w-3 h-3" />
                              Forwarded
                            </div>
                          )}
                          <div
                            className={`rounded-lg p-3 relative ${
                              isOwn
                                ? 'bg-primary text-primary-foreground'
                                : 'bg-secondary text-foreground'
                            }`}
                          >
                            {editingMessageId === msg.id ? (
                              <div className="flex flex-col gap-2">
                                <Textarea
                                  defaultValue={msg.content || ''}
                                  className="min-h-[60px]"
                                  ref={(el) => {
                                    if (el) {
                                      el.focus();
                                      el.setSelectionRange(el.value.length, el.value.length);
                                    }
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter' && !e.shiftKey) {
                                      e.preventDefault();
                                      handleEditMessage(msg.id, e.currentTarget.value);
                                    }
                                    if (e.key === 'Escape') {
                                      setEditingMessageId(null);
                                    }
                                  }}
                                />
                                <div className="flex gap-2">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setEditingMessageId(null)}
                                  >
                                    Cancel
                                  </Button>
                                  <Button
                                    size="sm"
                                    onClick={(e) => {
                                      const textarea = e.currentTarget.parentElement?.previousElementSibling as HTMLTextAreaElement;
                                      if (textarea) handleEditMessage(msg.id, textarea.value);
                                    }}
                                  >
                                    Save
                                  </Button>
                                </div>
                              </div>
                            ) : (
                              <>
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
                                {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                                  <div className="flex flex-wrap gap-1 mt-2">
                                    {Object.entries(msg.reactions).map(([emoji, userIds]) => (
                                      <button
                                        key={emoji}
                                        onClick={() => handleAddReaction(msg.id, emoji)}
                                        className={`flex items-center gap-1 px-2 py-1 rounded-full text-xs border ${
                                          userIds.includes(user?.id || '')
                                            ? 'bg-primary/20 border-primary'
                                            : 'bg-background border-border'
                                        }`}
                                      >
                                        <span>{emoji}</span>
                                        <span>{userIds.length}</span>
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </>
                            )}
                            <div className={`absolute ${isOwn ? 'left-0' : 'right-0'} -top-8 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1`}>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="icon" className="h-6 w-6">
                                    <MoreVertical className="w-3 h-3" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent>
                                  {isOwn && (
                                    <DropdownMenuItem onClick={() => setEditingMessageId(msg.id)}>
                                      <Edit2 className="w-4 h-4 mr-2" />
                                      Edit
                                    </DropdownMenuItem>
                                  )}
                                  <DropdownMenuItem onClick={() => handleReplyToMessage(msg)}>
                                    <Reply className="w-4 h-4 mr-2" />
                                    Reply
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleForwardMessage(msg)}>
                                    <Forward className="w-4 h-4 mr-2" />
                                    Forward
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handlePinMessage(msg.id, !msg.is_pinned)}>
                                    <Pin className="w-4 h-4 mr-2" />
                                    {msg.is_pinned ? 'Unpin' : 'Pin'}
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => setShowReactions(msg.id)}>
                                    <Smile className="w-4 h-4 mr-2" />
                                    Add Reaction
                                  </DropdownMenuItem>
                                  {msg.thread_id && (
                                    <DropdownMenuItem onClick={() => loadThreadReplies(msg.thread_id!)}>
                                      <MessageSquare className="w-4 h-4 mr-2" />
                                      View Thread
                                    </DropdownMenuItem>
                                  )}
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>
                          <div className={`flex items-center gap-1 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                            {getReadStatus(msg)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                  {Array.from(typingUsers).length > 0 && (
                    <div className="text-xs text-muted-foreground italic">
                      {Array.from(typingUsers).map(id => profiles[id]?.name).filter(Boolean).join(', ')} {Array.from(typingUsers).length === 1 ? 'is' : 'are'} typing...
                    </div>
                  )}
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
                  onChange={handleInputChangeWithTyping}
                  placeholder="Type a message..."
                  className="flex-1 min-h-[36px] sm:min-h-[40px] max-h-[100px] sm:max-h-[120px] resize-none text-sm"
                  rows={1}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey && !showMentionPopover) {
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

      {/* Reactions Picker Dialog */}
      <Dialog open={!!showReactions} onOpenChange={(open) => !open && setShowReactions(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Reaction</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-6 gap-2 p-4">
            {['👍', '❤️', '😂', '😮', '😢', '🙏', '🔥', '👏', '🎉', '💯', '✅', '❌'].map(emoji => (
              <button
                key={emoji}
                onClick={() => {
                  if (showReactions) {
                    handleAddReaction(showReactions, emoji);
                    setShowReactions(null);
                  }
                }}
                className="text-2xl p-2 hover:bg-secondary rounded transition-colors"
              >
                {emoji}
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Chat Settings</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Label htmlFor="notifications-enabled">Enable Notifications</Label>
              <Switch
                id="notifications-enabled"
                checked={notificationPrefs.enabled}
                onCheckedChange={(checked) => updateNotificationPrefs({ enabled: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="sound-enabled">Sound Notifications</Label>
              <Switch
                id="sound-enabled"
                checked={notificationPrefs.sound_enabled}
                onCheckedChange={(checked) => updateNotificationPrefs({ sound_enabled: checked })}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="desktop-enabled">Desktop Notifications</Label>
              <Switch
                id="desktop-enabled"
                checked={notificationPrefs.desktop_enabled}
                onCheckedChange={(checked) => updateNotificationPrefs({ desktop_enabled: checked })}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="email-enabled">Email Notifications</Label>
              <Switch
                id="email-enabled"
                checked={notificationPrefs.email_enabled}
                onCheckedChange={(checked) => updateNotificationPrefs({ email_enabled: checked })}
                disabled={!notificationPrefs.enabled}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label htmlFor="mention-only">Mentions Only</Label>
              <Switch
                id="mention-only"
                checked={notificationPrefs.mention_only}
                onCheckedChange={(checked) => updateNotificationPrefs({ mention_only: checked })}
                disabled={!notificationPrefs.enabled}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Thread View Dialog */}
      <Dialog open={!!showThread} onOpenChange={(open) => !open && setShowThread(null)}>
        <DialogContent className="max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Thread</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto max-h-[60vh] space-y-4">
            {threadMessages.map((msg) => {
              const profile = profiles[msg.user_id];
              return (
                <div key={msg.id} className="flex gap-2">
                  <Avatar className="w-6 h-6">
                    <AvatarFallback className="text-xs">
                      {profile?.name?.slice(0, 2).toUpperCase() || '??'}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <div className="text-xs font-medium">{profile?.name}</div>
                    <div className="text-sm">{msg.content}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
