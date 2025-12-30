import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { Bell, X, Check, CheckCheck, Clock, AlertTriangle, UserPlus, Trash2, Filter } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatDistanceToNow, format, isToday, isYesterday, isThisWeek } from 'date-fns';
import { cn } from '@/lib/utils';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (view: 'project') => void;
}

type FilterType = 'all' | 'task-assigned' | 'status-update' | 'deadline-approaching' | 'deadline-passed';
type FilterRead = 'all' | 'unread' | 'read';

export function NotificationPanel({ isOpen, onClose, onNavigate }: NotificationPanelProps) {
  const {
    notifications,
    currentUser,
    tasks,
    selectedProjectId,
    setSelectedProjectId,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    deleteAllReadNotifications,
    unreadNotificationCount
  } = useApp();

  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterRead, setFilterRead] = useState<FilterRead>('all');

  const userNotifications = useMemo(() => {
    return notifications.filter(n => n.userId === currentUser?.id);
  }, [notifications, currentUser]);

  const filteredNotifications = useMemo(() => {
    let filtered = userNotifications;

    if (filterType !== 'all') {
      filtered = filtered.filter(n => n.type === filterType);
    }

    if (filterRead === 'unread') {
      filtered = filtered.filter(n => !n.read);
    } else if (filterRead === 'read') {
      filtered = filtered.filter(n => n.read);
    }

    return filtered;
  }, [userNotifications, filterType, filterRead]);

  // Group notifications by date
  const groupedNotifications = useMemo(() => {
    const groups: { [key: string]: typeof filteredNotifications } = {};
    
    filteredNotifications.forEach(notification => {
      const date = new Date(notification.createdAt);
      let groupKey: string;

      if (isToday(date)) {
        groupKey = 'Today';
      } else if (isYesterday(date)) {
        groupKey = 'Yesterday';
      } else if (isThisWeek(date)) {
        groupKey = 'This Week';
      } else {
        groupKey = format(date, 'MMMM yyyy');
      }

      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(notification);
    });

    return groups;
  }, [filteredNotifications]);

  const handleNotificationClick = (notification: typeof userNotifications[0]) => {
    // Mark as read
    if (!notification.read) {
      markNotificationRead(notification.id);
    }

    // Navigate to task if taskId exists
    if (notification.taskId) {
      const task = tasks.find(t => t.id === notification.taskId);
      if (task && task.projectId) {
        setSelectedProjectId(task.projectId);
        // Navigate to project view
        onNavigate?.('project');
        // Close panel
        onClose();
      }
    }
  };

  const handleDelete = (e: React.MouseEvent, notificationId: string) => {
    e.stopPropagation();
    deleteNotification(notificationId);
  };

  const handleDeleteAllRead = () => {
    deleteAllReadNotifications();
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'task-assigned':
        return <UserPlus className="w-4 h-4 text-primary" />;
      case 'status-update':
        return <Check className="w-4 h-4 text-green-500" />;
      case 'deadline-approaching':
        return <Clock className="w-4 h-4 text-yellow-500" />;
      case 'deadline-passed':
        return <AlertTriangle className="w-4 h-4 text-red-500" />;
      default:
        return <Bell className="w-4 h-4" />;
    }
  };

  if (!currentUser) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/50 backdrop-blur-sm z-40"
            onClick={onClose}
          />
          
          {/* Panel */}
          <motion.div
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="fixed right-0 top-0 h-full w-96 bg-card border-l border-border shadow-2xl z-50 flex flex-col"
          >
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-border">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-primary" />
                <h3 className="font-semibold text-foreground">Notifications</h3>
                {unreadNotificationCount > 0 && (
                  <span className="px-2 py-0.5 bg-primary/20 text-primary text-xs rounded-full">
                    {unreadNotificationCount} new
                  </span>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={onClose}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>

            {/* Filters */}
            <div className="p-3 border-b border-border flex gap-2">
              <Select value={filterType} onValueChange={(value) => setFilterType(value as FilterType)}>
                <SelectTrigger className="h-8 text-xs flex-1">
                  <Filter className="w-3 h-3 mr-2" />
                  <SelectValue placeholder="Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="task-assigned">Task Assigned</SelectItem>
                  <SelectItem value="status-update">Status Update</SelectItem>
                  <SelectItem value="deadline-approaching">Deadline Approaching</SelectItem>
                  <SelectItem value="deadline-passed">Deadline Passed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filterRead} onValueChange={(value) => setFilterRead(value as FilterRead)}>
                <SelectTrigger className="h-8 text-xs flex-1">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  <SelectItem value="unread">Unread</SelectItem>
                  <SelectItem value="read">Read</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Actions */}
            {(unreadNotificationCount > 0 || filteredNotifications.some(n => n.read)) && (
              <div className="px-4 py-2 border-b border-border flex gap-2">
                {unreadNotificationCount > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={markAllNotificationsRead}
                    className="text-xs h-7"
                  >
                    <CheckCheck className="w-3 h-3 mr-1" />
                    Mark all read
                  </Button>
                )}
                {filteredNotifications.some(n => n.read) && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDeleteAllRead}
                    className="text-xs h-7 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-3 h-3 mr-1" />
                    Delete read
                  </Button>
                )}
              </div>
            )}

            {/* Notification List */}
            <div className="flex-1 overflow-y-auto">
              {filteredNotifications.length === 0 ? (
                <div className="p-8 text-center text-muted-foreground">
                  <Bell className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="font-medium">No notifications</p>
                  <p className="text-sm mt-1">
                    {filterType !== 'all' || filterRead !== 'all' 
                      ? 'Try adjusting your filters'
                      : "We'll notify you when something important happens"}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {Object.entries(groupedNotifications).map(([groupKey, groupNotifications]) => (
                    <div key={groupKey}>
                      <div className="px-4 py-2 text-xs font-semibold text-muted-foreground bg-secondary/50 sticky top-0">
                        {groupKey}
                      </div>
                      {groupNotifications.map((notification) => (
                        <motion.div
                          key={notification.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={cn(
                            'p-4 hover:bg-accent/30 cursor-pointer transition-colors group relative',
                            !notification.read && 'bg-primary/5'
                          )}
                          onClick={() => handleNotificationClick(notification)}
                        >
                          <div className="flex gap-3">
                            <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                              {getNotificationIcon(notification.type)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <p className={cn(
                                  'text-sm',
                                  !notification.read ? 'font-medium text-foreground' : 'text-muted-foreground'
                                )}>
                                  {notification.title}
                                </p>
                                <div className="flex items-center gap-2 shrink-0">
                                  {!notification.read && (
                                    <div className="w-2 h-2 rounded-full bg-primary shrink-0 mt-1.5" />
                                  )}
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                                    onClick={(e) => handleDelete(e, notification.id)}
                                  >
                                    <Trash2 className="w-3 h-3 text-destructive" />
                                  </Button>
                                </div>
                              </div>
                              <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">
                                {notification.message}
                              </p>
                              <p className="text-xs text-muted-foreground mt-2">
                                {formatDistanceToNow(notification.createdAt, { addSuffix: true })}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}