import { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { useApp } from '@/context/AppContext';
import { format, formatDistanceToNow, startOfDay, endOfDay } from 'date-fns';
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
  User,
  Folder,
  Target,
  ListTodo,
  Search,
  Calendar as CalendarIcon,
  X,
  ExternalLink
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

interface ActivityLog {
  id: string;
  user_id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  entity_name: string | null;
  details: any;
  created_at: string;
  profile?: {
    id: string;
    name: string;
    avatar: string | null;
  };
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
  started: Clock,
  finished: CheckCircle,
};

const ENTITY_ICONS: Record<string, typeof Activity> = {
  project: Folder,
  task: ListTodo,
  milestone: Target,
  message: MessageCircle,
  resource: FileUp,
  user: User,
  meeting: CalendarIcon,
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
  started: 'bg-green-500/20 text-green-500',
  finished: 'bg-primary/20 text-primary',
};

const ITEMS_PER_PAGE = 50;

// Memoized log item component for performance
const LogItem = memo(({ 
  log, 
  onEntityClick 
}: { 
  log: ActivityLog; 
  onEntityClick: (entityType: string, entityId: string | null) => void;
}) => {
  const ActionIcon = ACTION_ICONS[log.action] || Activity;
  const EntityIcon = ENTITY_ICONS[log.entity_type] || Activity;
  const actionColor = ACTION_COLORS[log.action] || 'bg-muted text-muted-foreground';
  const profile = log.profile;
  const userName = profile?.name || 'Unknown user';
  const entityName = log.entity_name || log.entity_type;
  const isClickable = log.entity_id && ['project', 'task', 'milestone', 'meeting'].includes(log.entity_type);

  const formatLogMessage = () => {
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
      case 'started':
        return <><strong>{userName}</strong> started {log.entity_type} <strong>{entityName}</strong></>;
      case 'finished':
        return <><strong>{userName}</strong> finished {log.entity_type} <strong>{entityName}</strong></>;
      default:
        return <><strong>{userName}</strong> {log.action} {log.entity_type} <strong>{entityName}</strong></>;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-4 hover:bg-accent/30 transition-colors group"
    >
      <div className="flex items-start gap-3">
        <Avatar className="w-8 h-8 shrink-0">
          {profile?.avatar && (
            <AvatarImage src={profile.avatar} alt={userName} />
          )}
          <AvatarFallback className="text-xs bg-primary/20 text-primary">
            {userName?.slice(0, 2).toUpperCase() || '??'}
          </AvatarFallback>
        </Avatar>

        <div className="flex-1 min-w-0">
          <p className="text-sm text-foreground">
            {formatLogMessage()}
            {isClickable && (
              <Button
                variant="ghost"
                size="sm"
                className="h-auto p-0 ml-2 text-xs text-primary hover:text-primary/80 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => onEntityClick(log.entity_type, log.entity_id)}
              >
                <ExternalLink className="w-3 h-3 mr-1" />
                View
              </Button>
            )}
          </p>
          
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            <Badge variant="outline" className={cn("text-xs", actionColor)}>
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
            <div className="mt-2 text-xs text-muted-foreground bg-muted/50 rounded p-2 max-w-2xl">
              {Object.entries(log.details).map(([key, value]) => (
                <div key={key} className="break-words">
                  <span className="font-medium capitalize">{key.replace(/_/g, ' ')}:</span>{' '}
                  {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value)}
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
});

LogItem.displayName = 'LogItem';

export function LogsView() {
  const { user } = useAuth();
  const { setSelectedProjectId } = useApp();
  const [searchParams, setSearchParams] = useSearchParams();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [filterAction, setFilterAction] = useState<string>('all');
  const [filterEntity, setFilterEntity] = useState<string>('all');
  const [filterUser, setFilterUser] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFrom, setDateFrom] = useState<Date | undefined>();
  const [dateTo, setDateTo] = useState<Date | undefined>();
  const [allProfiles, setAllProfiles] = useState<Record<string, { id: string; name: string; avatar: string | null }>>({});

  // Fetch all profiles once
  const fetchProfiles = useCallback(async () => {
    try {
      const data = await api.getProfiles();
      if (Array.isArray(data)) {
        const profileMap: Record<string, { id: string; name: string; avatar: string | null }> = {};
        data.forEach((p: any) => { profileMap[p.id] = { id: p.id, name: p.name, avatar: p.avatar }; });
        setAllProfiles(profileMap);
      }
    } catch (error) {
      console.error('Error fetching profiles:', error);
    }
  }, []);

  // Fetch logs with pagination and filters
  const fetchLogs = useCallback(async (reset = true, offset = 0) => {
    try {
      if (reset) {
        setLoading(true);
        setLogs([]);
      } else {
        setLoadingMore(true);
      }

      // Note: API client currently doesn't support filtering, so we fetch all and filter client-side
      // TODO: Add filtering support to backend API endpoint
      const data = await api.getActivityLogs();
      let filtered = Array.isArray(data) ? [...data] : [];

      // Apply filters
      if (filterAction !== 'all') {
        filtered = filtered.filter(log => log.action === filterAction);
      }
      if (filterEntity !== 'all') {
        filtered = filtered.filter(log => log.entity_type === filterEntity);
      }
      if (filterUser !== 'all') {
        filtered = filtered.filter(log => log.user_id === filterUser);
      }
      if (dateFrom) {
        filtered = filtered.filter(log => new Date(log.created_at) >= dateFrom);
      }
      if (dateTo) {
        const endDate = endOfDay(dateTo);
        filtered = filtered.filter(log => new Date(log.created_at) <= endDate);
      }

      // Sort by created_at descending
      filtered.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

      // Apply pagination
      const paginated = filtered.slice(offset, offset + ITEMS_PER_PAGE);

      // Enrich logs with profile data
      const enrichedLogs = paginated.map(log => ({
        ...log,
        profile: allProfiles[log.user_id]
      })) as ActivityLog[];

      if (reset) {
        setLogs(enrichedLogs);
      } else {
        setLogs(prev => [...prev, ...enrichedLogs]);
      }

      setHasMore(filtered.length > offset + ITEMS_PER_PAGE);
    } catch (error) {
      console.error('Error fetching logs:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [filterAction, filterEntity, filterUser, dateFrom, dateTo, allProfiles]);

  useEffect(() => {
    fetchProfiles();
  }, [fetchProfiles]);

  useEffect(() => {
    if (Object.keys(allProfiles).length > 0) {
      fetchLogs(true, 0);
    }
  }, [filterAction, filterEntity, filterUser, dateFrom, dateTo, allProfiles]);

  // Note: Realtime updates removed - would need Socket.io implementation
  // TODO: Add Socket.io realtime updates for activity logs

  const handleRefresh = () => {
    setRefreshing(true);
    fetchLogs(true, 0);
  };

  const handleLoadMore = () => {
    if (!loadingMore && hasMore) {
      fetchLogs(false, logs.length);
    }
  };

  const handleEntityClick = useCallback((entityType: string, entityId: string | null) => {
    if (!entityId) return;

    if (entityType === 'project') {
      setSelectedProjectId(entityId);
      setSearchParams({ view: 'project' }, { replace: true });
    } else if (entityType === 'meeting') {
      // Navigate to meeting detail - adjust based on your routing
      window.location.href = `/meetings/${entityId}`;
    } else if (entityType === 'task' || entityType === 'milestone') {
      // For tasks and milestones, navigate to project view
      // You might need to fetch the project ID from the entity
      // For now, just navigate to project view
      setSearchParams({ view: 'project' }, { replace: true });
    }
  }, [setSelectedProjectId, setSearchParams]);

  // Filter and search logs
  const filteredLogs = useMemo(() => {
    let result = logs;

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      result = result.filter(log => {
        const profile = log.profile;
        const userName = profile?.name || '';
        const entityName = log.entity_name || '';
        return (
          userName.toLowerCase().includes(query) ||
          entityName.toLowerCase().includes(query) ||
          log.action.toLowerCase().includes(query) ||
          log.entity_type.toLowerCase().includes(query) ||
          (log.details && JSON.stringify(log.details).toLowerCase().includes(query))
        );
      });
    }

    return result;
  }, [logs, searchQuery]);

  // Get unique values for filter dropdowns from all logs (not just filtered)
  const filterOptions = useMemo(() => {
    const actions = [...new Set(logs.map(l => l.action))].sort();
    const entities = [...new Set(logs.map(l => l.entity_type))].sort();
    const userIds = [...new Set(logs.map(l => l.user_id))].filter(id => allProfiles[id]);
    
    return { actions, entities, userIds };
  }, [logs, allProfiles]);

  // Calculate stats
  const stats = useMemo(() => {
    const today = startOfDay(new Date());
    const todayLogs = logs.filter(l => new Date(l.created_at) >= today);
    const uniqueUsers = new Set(logs.map(l => l.user_id)).size;
    
    // Most common action
    const actionCounts: Record<string, number> = {};
    logs.forEach(l => {
      actionCounts[l.action] = (actionCounts[l.action] || 0) + 1;
    });
    const mostCommonAction = Object.entries(actionCounts)
      .sort(([, a], [, b]) => b - a)[0]?.[0] || 'N/A';

    return {
      total: logs.length,
      today: todayLogs.length,
      activeUsers: uniqueUsers,
      mostCommon: mostCommonAction
    };
  }, [logs]);

  const clearDateFilter = () => {
    setDateFrom(undefined);
    setDateTo(undefined);
  };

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

  const hasActiveFilters = filterAction !== 'all' || 
    filterEntity !== 'all' || 
    filterUser !== 'all' || 
    dateFrom || 
    dateTo || 
    searchQuery.trim();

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
          disabled={refreshing || loading}
        >
          <RefreshCw className={`w-4 h-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </motion.div>

      {/* Search */}
      <motion.div variants={itemVariants} className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4" />
        <Input
          placeholder="Search activities by user, entity, action, or details..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="sm"
            className="absolute right-1 top-1/2 transform -translate-y-1/2 h-7 w-7 p-0"
            onClick={() => setSearchQuery('')}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </motion.div>

      {/* Filters */}
      <motion.div variants={itemVariants} className="flex flex-wrap gap-3 items-center">
        <Select value={filterAction} onValueChange={setFilterAction}>
          <SelectTrigger className="w-[140px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="Action" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Actions</SelectItem>
            {filterOptions.actions.map(action => (
              <SelectItem key={action} value={action} className="capitalize">
                {action.replace(/_/g, ' ')}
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
            {filterOptions.entities.map(entity => (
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
            {filterOptions.userIds.map(userId => (
              <SelectItem key={userId} value={userId}>
                {allProfiles[userId]?.name || 'Unknown'}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        {/* Date Range Filter */}
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-[200px] justify-start text-left font-normal",
                (!dateFrom && !dateTo) && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {dateFrom && dateTo
                ? `${format(dateFrom, 'MMM d')} - ${format(dateTo, 'MMM d')}`
                : dateFrom
                ? format(dateFrom, 'MMM d, yyyy')
                : 'Date range'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <div className="p-3 space-y-3">
              <div>
                <label className="text-xs font-medium mb-1 block">From</label>
                <Calendar
                  mode="single"
                  selected={dateFrom}
                  onSelect={setDateFrom}
                  initialFocus
                />
              </div>
              <div>
                <label className="text-xs font-medium mb-1 block">To</label>
                <Calendar
                  mode="single"
                  selected={dateTo}
                  onSelect={setDateTo}
                  disabled={(date) => dateFrom ? date < dateFrom! : false}
                  initialFocus
                />
              </div>
              {(dateFrom || dateTo) && (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={clearDateFilter}
                >
                  Clear dates
                </Button>
              )}
            </div>
          </PopoverContent>
        </Popover>

        {hasActiveFilters && (
          <Button 
            variant="ghost" 
            size="sm"
            onClick={() => {
              setFilterAction('all');
              setFilterEntity('all');
              setFilterUser('all');
              setDateFrom(undefined);
              setDateTo(undefined);
              setSearchQuery('');
            }}
          >
            Clear all filters
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Total Activities</p>
          <p className="text-2xl font-bold text-foreground">{stats.total}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Today</p>
          <p className="text-2xl font-bold text-foreground">{stats.today}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Active Users</p>
          <p className="text-2xl font-bold text-foreground">{stats.activeUsers}</p>
        </div>
        <div className="bg-card border border-border rounded-lg p-4">
          <p className="text-xs text-muted-foreground">Most Common</p>
          <p className="text-lg font-bold text-foreground capitalize">
            {stats.mostCommon.replace(/_/g, ' ')}
          </p>
        </div>
      </motion.div>

      {/* Activity Timeline */}
      <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl">
        <div className="p-4 border-b border-border">
          <h2 className="font-semibold text-foreground">
            Activity Timeline
            {searchQuery && (
              <span className="text-sm font-normal text-muted-foreground ml-2">
                ({filteredLogs.length} {filteredLogs.length === 1 ? 'result' : 'results'})
              </span>
            )}
          </h2>
        </div>
        
        <ScrollArea className="h-[calc(100vh-500px)] min-h-[500px]">
          {loading && logs.length === 0 ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-muted-foreground">
              <Activity className="w-12 h-12 mb-4 opacity-50" />
              <p className="font-medium">
                {hasActiveFilters ? 'No activities match your filters' : 'No activity yet'}
              </p>
              <p className="text-sm">
                {hasActiveFilters 
                  ? 'Try adjusting your filters or search query'
                  : 'Activity will appear here as users interact with the app'}
              </p>
            </div>
          ) : (
            <>
              <div className="divide-y divide-border">
                {filteredLogs.map((log) => (
                  <LogItem
                    key={log.id}
                    log={log}
                    onEntityClick={handleEntityClick}
                  />
                ))}
              </div>
              {hasMore && !loadingMore && !searchQuery && (
                <div className="p-4 text-center">
                  <Button
                    variant="outline"
                    onClick={handleLoadMore}
                    disabled={loadingMore}
                  >
                    Load More
                  </Button>
                </div>
              )}
              {loadingMore && (
                <div className="p-4 text-center">
                  <div className="inline-flex items-center gap-2 text-sm text-muted-foreground">
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    Loading more...
                  </div>
                </div>
              )}
            </>
          )}
        </ScrollArea>
      </motion.div>
    </motion.div>
  );
}
