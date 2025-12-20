import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { format, formatDistanceToNow } from 'date-fns';
import { 
  Activity, 
  Plus, 
  Trash2, 
  Edit2, 
  CheckCircle, 
  FolderPlus, 
  UserPlus,
  MessageCircle,
  FileUp,
  Clock,
  Filter,
  RefreshCw,
  ChevronDown,
  User,
  Folder,
  Target,
  ListTodo
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  details: any;
  created_at: string;
}

interface Profile {
  id: string;
  name: string;
  avatar: string | null;
}

const ACTION_ICONS: Record<string, typeof Activity> = {
  created: Plus,
  deleted: Trash2,
  updated: Edit2,
  completed: CheckCircle,
  sent: MessageCircle,
  uploaded: FileUp,
  logged_time: Clock,
  joined: UserPlus,
};

const ENTITY_ICONS: Record<string, typeof Activity> = {
  project: Folder,
  task: ListTodo,
  milestone: Target,
  message: MessageCircle,
  resource: FileUp,
  user: User,
};

const ACTION_COLORS: Record<string, string> = {
  created: 'bg-success/20 text-success',
  deleted: 'bg-destructive/20 text-destructive',
  updated: 'bg-warning/20 text-warning',
  completed: 'bg-primary/20 text-primary',
  sent: 'bg-blue-500/20 text-blue-500',
  uploaded: 'bg-purple-500/20 text-purple-500',
  logged_time: 'bg-cyan-500/20 text-cyan-500',
  joined: 'bg-emerald-500/20 text-emerald-500',
};

export function LogsView() {
  const { user } = useAuth();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filterAction, setFilterAction] = useState<string>('all');
  const [filterEntity, setFilterEntity] = useState<string>('all');
  const [filterUser, setFilterUser] = useState<string>('all');

  const fetchProfiles = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('id, name, avatar');
    if (data) {
      const profileMap: Record<string, Profile> = {};
      data.forEach(p => { profileMap[p.id] = p; });
      setProfiles(profileMap);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    try {
      let query = supabase
        .from('activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(200);

      if (filterAction !== 'all') {
        query = query.eq('action', filterAction);
      }
      if (filterEntity !== 'all') {
        query = query.eq('entity_type', filterEntity);
      }
      if (filterUser !== 'all') {
        query = query.eq('user_id', filterUser);
      }

      const { data, error } = await query;

      if (error) throw error;
      setLogs(data || []);
    } catch (error) {
      console.error('Error fetching logs:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [filterAction, filterEntity, filterUser]);

  useEffect(() => {
    fetchProfiles();
    fetchLogs();
  }, [fetchProfiles, fetchLogs]);

  // Subscribe to realtime updates
  useEffect(() => {
    const channel = supabase
      .channel('activity-logs')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs'
        },
        (payload) => {
          setLogs(prev => [payload.new as ActivityLog, ...prev]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchLogs();
  };

  const getActionIcon = (action: string) => {
    return ACTION_ICONS[action] || Activity;
  };

  const getEntityIcon = (entityType: string) => {
    return ENTITY_ICONS[entityType] || Activity;
  };

  const getActionColor = (action: string) => {
    return ACTION_COLORS[action] || 'bg-muted text-muted-foreground';
  };

  const formatLogMessage = (log: ActivityLog) => {
    const profile = profiles[log.user_id];
    const userName = profile?.name || 'Unknown user';
    const entityName = log.entity_name || log.entity_type;

    switch (log.action) {
      case 'created':
        return <><strong>{userName}</strong> created {log.entity_type} <strong>{entityName}</strong></>;
      case 'deleted':
        return <><strong>{userName}</strong> deleted {log.entity_type} <strong>{entityName}</strong></>;
      case 'updated':
        return <><strong>{userName}</strong> updated {log.entity_type} <strong>{entityName}</strong></>;
      case 'completed':
        return <><strong>{userName}</strong> completed task <strong>{entityName}</strong></>;
      case 'sent':
        return <><strong>{userName}</strong> sent a message</>;
      case 'uploaded':
        return <><strong>{userName}</strong> uploaded file <strong>{entityName}</strong></>;
      case 'logged_time':
        return <><strong>{userName}</strong> logged time on <strong>{entityName}</strong></>;
      case 'joined':
        return <><strong>{userName}</strong> joined the workspace</>;
      default:
        return <><strong>{userName}</strong> {log.action} {log.entity_type} <strong>{entityName}</strong></>;
    }
  };

  const uniqueActions = [...new Set(logs.map(l => l.action))];
  const uniqueEntities = [...new Set(logs.map(l => l.entity_type))];
  const uniqueUsers = [...new Set(logs.map(l => l.user_id))];

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, x: -20 },
    show: { opacity: 1, x: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground flex items-center gap-2">
            <Activity className="w-6 h-6 text-primary" />
            Activity Logs
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track all user activity across your workspace
          </p>
        </div>
        <Button 
          variant="outline" 
          size="sm" 
          onClick={handleRefresh}
          disabled={refreshing}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </motion.div>

      {/* Filters */}
      <motion.div variants={itemVariants} className="flex flex-wrap gap-3">
        <Select value={filterAction} onValueChange={setFilterAction}>
          <SelectTrigger className="w-[140px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            {uniqueActions.map(action => (
              <SelectItem key={action} value={action} className="capitalize">
                {action.replace('_', ' ')}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterEntity} onValueChange={setFilterEntity}>
          <SelectTrigger className="w-[140px]">
            <SelectValue placeholder="Entity" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            {uniqueEntities.map(entity => (
              <SelectItem key={entity} value={entity} className="capitalize">
                {entity}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={filterUser} onValueChange={setFilterUser}>
          <SelectTrigger className="w-[160px]">
            <User className="w-4 h-4 mr-2" />
            <SelectValue placeholder="User" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Users</SelectItem>
            {uniqueUsers.map(userId => (
              <SelectItem key={userId} value={userId}>
                {profiles[userId]?.name || 'Unknown'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {(filterAction !== 'all' || filterEntity !== 'all' || filterUser !== 'all') && (
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => {
              setFilterAction('all');
              setFilterEntity('all');
              setFilterUser('all');
            }}
          >
            Clear filters
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Total Activities</p>
          <p className="text-2xl font-bold text-foreground">{logs.length}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Today</p>
          <p className="text-2xl font-bold text-foreground">
            {logs.filter(l => 
              new Date(l.created_at).toDateString() === new Date().toDateString()
            ).length}
          </p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Active Users</p>
          <p className="text-2xl font-bold text-foreground">
            {new Set(logs.map(l => l.user_id)).size}
          </p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Most Common</p>
          <p className="text-lg font-bold text-foreground capitalize">
            {uniqueActions[0]?.replace('_', ' ') || 'N/A'}
          </p>
        </div>
      </motion.div>

      {/* Activity Timeline */}
      <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold text-foreground">Activity Timeline</h2>
        </div>
        
        <ScrollArea className="h-[500px]">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : logs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Activity className="w-12 h-12 mb-4 opacity-50" />
              <p className="font-medium">No activity yet</p>
              <p className="text-sm">Activity will appear here as users interact with the app</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {logs.map((log, index) => {
                const profile = profiles[log.user_id];
                const ActionIcon = getActionIcon(log.action);
                const EntityIcon = getEntityIcon(log.entity_type);

                return (
                  <motion.div
                    key={log.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.02 }}
                    className="p-4 hover:bg-accent/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar className="w-8 h-8 shrink-0">
                        <AvatarFallback className="text-xs bg-primary/20 text-primary">
                          {profile?.name?.slice(0, 2).toUpperCase() || '??'}
                        </AvatarFallback>
                      </Avatar>

                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">
                          {formatLogMessage(log)}
                        </p>
                        
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className={`text-xs ${getActionColor(log.action)}`}>
                            <ActionIcon className="w-3 h-3 mr-1" />
                            {log.action.replace('_', ' ')}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            <EntityIcon className="w-3 h-3 mr-1" />
                            {log.entity_type}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(log.created_at), { addSuffix: true })}
                          </span>
                        </div>

                        {log.details && Object.keys(log.details).length > 0 && (
                          <div className="mt-2 text-xs text-muted-foreground bg-muted/50 rounded p-2">
                            {Object.entries(log.details).map(([key, value]) => (
                              <div key={key}>
                                <span className="font-medium">{key}:</span> {String(value)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <span className="text-xs text-muted-foreground shrink-0">
                        {format(new Date(log.created_at), 'MMM d, HH:mm')}
                      </span>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </motion.div>
    </motion.div>
  );
}
