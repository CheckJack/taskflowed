import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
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
import { 
  Users, 
  Mail, 
  Search, 
  Calendar,
  Loader2,
  MessageSquare,
  Plus,
  CheckCircle2,
  Clock,
  Video,
  FolderKanban,
  MoreVertical,
  Grid3x3,
  List,
  ArrowUpDown,
  Filter,
  X
} from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { CreateTaskDialog } from './CreateTaskDialog';

interface TeamMember {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  created_at: string;
  updated_at: string;
}

interface MemberStats {
  tasksAssigned: number;
  tasksCompleted: number;
  tasksInProgress: number;
  meetingsAttended: number;
  projectsInvolved: number;
  projectIds: string[];
}

type SortOption = 'name' | 'activity' | 'joinDate';
type ViewMode = 'list' | 'grid';

export function TeamMembersView() {
  const [, setSearchParams] = useSearchParams();
  const { 
    currentUser, 
    projects, 
    tasks, 
    meetings, 
    meetingParticipants,
    milestones,
    setSelectedProjectId 
  } = useApp();
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [filteredMembers, setFilteredMembers] = useState<TeamMember[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProject, setSelectedProject] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name');
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [loading, setLoading] = useState(true);
  const [createTaskDialog, setCreateTaskDialog] = useState<{
    open: boolean;
    assigneeId: string | null;
    initialProjectId?: string;
    initialMilestoneId?: string;
  }>({ open: false, assigneeId: null });

  useEffect(() => {
    fetchTeamMembers();
  }, []);

  // Calculate member stats
  const memberStats = useMemo(() => {
    const stats: Record<string, MemberStats> = {};
    
    teamMembers.forEach(member => {
      const memberTasks = tasks.filter(t => t.assigneeId === member.id);
      const memberMeetings = meetingParticipants
        .filter(p => p.userId === member.id)
        .map(p => meetings.find(m => m.id === p.meetingId))
        .filter(Boolean);
      
      const projectIds = new Set<string>();
      memberTasks.forEach(task => projectIds.add(task.projectId));
      memberMeetings.forEach(meeting => {
        if (meeting?.projectId) projectIds.add(meeting.projectId);
      });
      
      stats[member.id] = {
        tasksAssigned: memberTasks.length,
        tasksCompleted: memberTasks.filter(t => t.status === 'done').length,
        tasksInProgress: memberTasks.filter(t => t.status === 'in-progress').length,
        meetingsAttended: memberMeetings.length,
        projectsInvolved: projectIds.size,
        projectIds: Array.from(projectIds),
      };
    });
    
    return stats;
  }, [teamMembers, tasks, meetings, meetingParticipants]);

  // Filter and sort members
  useEffect(() => {
    let filtered = [...teamMembers];

    // Search filter
    if (searchQuery.trim() !== '') {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        member =>
          member.name.toLowerCase().includes(query) ||
          member.email.toLowerCase().includes(query)
      );
    }

    // Project filter
    if (selectedProject !== 'all') {
      filtered = filtered.filter(member => {
        const stats = memberStats[member.id];
        return stats?.projectIds.includes(selectedProject);
      });
    }

    // Sort
    filtered.sort((a, b) => {
      switch (sortBy) {
        case 'name':
          return a.name.localeCompare(b.name);
        case 'activity':
          const aStats = memberStats[a.id];
          const bStats = memberStats[b.id];
          const aActivity = (aStats?.tasksAssigned || 0) + (aStats?.meetingsAttended || 0);
          const bActivity = (bStats?.tasksAssigned || 0) + (bStats?.meetingsAttended || 0);
          return bActivity - aActivity;
        case 'joinDate':
          const dateA = a.created_at ? new Date(a.created_at).getTime() : 0;
          const dateB = b.created_at ? new Date(b.created_at).getTime() : 0;
          if (isNaN(dateA)) return 1;
          if (isNaN(dateB)) return -1;
          return dateB - dateA;
        default:
          return 0;
      }
    });

    setFilteredMembers(filtered);
  }, [searchQuery, selectedProject, sortBy, teamMembers, memberStats]);

  const fetchTeamMembers = async () => {
    try {
      setLoading(true);
      const profiles = await api.getProfiles();
      setTeamMembers(profiles as TeamMember[]);
    } catch (error) {
      console.error('Error fetching team members:', error);
    } finally {
      setLoading(false);
    }
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const getAvatarColor = (id: string) => {
    const colors = [
      'bg-blue-500',
      'bg-green-500',
      'bg-purple-500',
      'bg-pink-500',
      'bg-orange-500',
      'bg-teal-500',
      'bg-indigo-500',
      'bg-red-500',
    ];
    const index = id.charCodeAt(0) % colors.length;
    return colors[index];
  };

  const getMemberProjects = (memberId: string) => {
    const stats = memberStats[memberId];
    if (!stats) return [];
    return projects.filter(p => stats.projectIds.includes(p.id));
  };

  const handleAssignTask = (memberId: string) => {
    const stats = memberStats[memberId];
    // Pre-select first project and milestone if available, but allow user to change
    const initialProjectId = stats?.projectIds[0] || projects[0]?.id;
    const initialMilestoneId = initialProjectId 
      ? milestones.find(m => m.projectId === initialProjectId)?.id 
      : undefined;
    
    setCreateTaskDialog({ 
      open: true, 
      assigneeId: memberId,
      initialProjectId,
      initialMilestoneId
    });
  };

  const handleMessage = (memberId: string) => {
    // Open team chat and focus on this member
    // This would require integration with TeamChat component
    // For now, we'll just show a toast or navigate
    console.log('Message member:', memberId);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <motion.div
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Team Members</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage and view your team members' activity
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setViewMode(viewMode === 'list' ? 'grid' : 'list')}
          >
            {viewMode === 'list' ? (
              <>
                <Grid3x3 className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">Grid</span>
              </>
            ) : (
              <>
                <List className="w-4 h-4 sm:mr-2" />
                <span className="hidden sm:inline">List</span>
              </>
            )}
          </Button>
        </div>
      </motion.div>

      {/* Filters and Search */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="flex flex-col sm:flex-row gap-3"
      >
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by name or email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={selectedProject} onValueChange={setSelectedProject}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <Filter className="w-4 h-4 mr-2" />
            <SelectValue placeholder="All Projects" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            {projects.map(project => (
              <SelectItem key={project.id} value={project.id}>
                {project.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
          <SelectTrigger className="w-full sm:w-[180px]">
            <ArrowUpDown className="w-4 h-4 mr-2" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Sort by Name</SelectItem>
            <SelectItem value="activity">Sort by Activity</SelectItem>
            <SelectItem value="joinDate">Sort by Join Date</SelectItem>
          </SelectContent>
        </Select>
        {selectedProject !== 'all' && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSelectedProject('all')}
            className="shrink-0"
          >
            <X className="w-4 h-4" />
          </Button>
        )}
      </motion.div>

      {/* Team Members */}
      {filteredMembers.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="border-dashed border-border rounded-xl">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                <Users className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">
                {searchQuery || selectedProject !== 'all' ? 'No members found' : 'No team members yet'}
              </h3>
              <p className="text-sm text-muted-foreground text-center">
                {searchQuery || selectedProject !== 'all'
                  ? 'Try adjusting your filters'
                  : 'Team members will appear here once they join'}
              </p>
            </CardContent>
          </Card>
        </motion.div>
      ) : viewMode === 'grid' ? (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {filteredMembers.map((member, index) => {
            const stats = memberStats[member.id] || {
              tasksAssigned: 0,
              tasksCompleted: 0,
              tasksInProgress: 0,
              meetingsAttended: 0,
              projectsInvolved: 0,
              projectIds: [],
            };
            const memberProjects = getMemberProjects(member.id);

            return (
              <motion.div
                key={member.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
              >
                <Card className="h-full hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <Avatar className="w-12 h-12">
                          {member.avatar && (
                            <AvatarImage src={member.avatar} alt={member.name} />
                          )}
                          <AvatarFallback className={cn('text-white font-semibold', getAvatarColor(member.id))}>
                            {getInitials(member.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-base truncate">{member.name}</CardTitle>
                            {member.id === currentUser?.id && (
                              <Badge variant="secondary" className="text-xs">You</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                        </div>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onClick={() => handleAssignTask(member.id)}>
                            <Plus className="w-4 h-4 mr-2" />
                            Assign Task
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => handleMessage(member.id)}>
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Message
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => (window.location.href = `mailto:${member.email}`)}>
                            <Mail className="w-4 h-4 mr-2" />
                            Email
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {/* Stats */}
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Completed</span>
                        </div>
                        <p className="text-lg font-semibold">{stats.tasksCompleted}</p>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Clock className="w-3 h-3" />
                          <span>In Progress</span>
                        </div>
                        <p className="text-lg font-semibold">{stats.tasksInProgress}</p>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <Video className="w-3 h-3" />
                          <span>Meetings</span>
                        </div>
                        <p className="text-lg font-semibold">{stats.meetingsAttended}</p>
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs text-muted-foreground">
                          <FolderKanban className="w-3 h-3" />
                          <span>Projects</span>
                        </div>
                        <p className="text-lg font-semibold">{stats.projectsInvolved}</p>
                      </div>
                    </div>

                    {/* Projects */}
                    {memberProjects.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-xs font-medium text-muted-foreground">Projects</p>
                        <div className="flex flex-wrap gap-1.5">
                          {memberProjects.slice(0, 3).map(project => (
                            <Badge
                              key={project.id}
                              variant="outline"
                              className="text-xs cursor-pointer hover:bg-accent"
                              onClick={() => {
                                setSelectedProjectId(project.id);
                                setSearchParams({ view: 'project' }, { replace: true });
                              }}
                            >
                              <div
                                className="w-2 h-2 rounded-full mr-1.5"
                                style={{ backgroundColor: project.color }}
                              />
                              {project.name}
                            </Badge>
                          ))}
                          {memberProjects.length > 3 && (
                            <Badge variant="outline" className="text-xs">
                              +{memberProjects.length - 3}
                            </Badge>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Join Date */}
                    <div className="flex items-center gap-2 text-xs text-muted-foreground pt-2 border-t">
                      <Calendar className="w-3 h-3" />
                      <span>Member since {member.created_at && !isNaN(new Date(member.created_at).getTime()) 
                        ? format(new Date(member.created_at), 'MMM yyyy')
                        : 'Unknown'}</span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <Card className="rounded-xl">
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {filteredMembers.map((member, index) => {
                  const stats = memberStats[member.id] || {
                    tasksAssigned: 0,
                    tasksCompleted: 0,
                    tasksInProgress: 0,
                    meetingsAttended: 0,
                    projectsInvolved: 0,
                    projectIds: [],
                  };
                  const memberProjects = getMemberProjects(member.id);

                  return (
                    <motion.div
                      key={member.id}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.03 }}
                      className="p-4 sm:p-6 hover:bg-accent/30 transition-colors"
                    >
                      <div className="flex items-start gap-4">
                        {/* Avatar */}
                        <Avatar className="w-12 h-12 shrink-0">
                          {member.avatar && (
                            <AvatarImage src={member.avatar} alt={member.name} />
                          )}
                          <AvatarFallback className={cn('text-white font-semibold', getAvatarColor(member.id))}>
                            {getInitials(member.name)}
                          </AvatarFallback>
                        </Avatar>

                        {/* Main Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <h3 className="font-semibold text-foreground text-base sm:text-lg">
                                  {member.name}
                                </h3>
                                {member.id === currentUser?.id && (
                                  <Badge variant="secondary" className="text-xs">You</Badge>
                                )}
                              </div>
                              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4 text-sm">
                                <a
                                  href={`mailto:${member.email}`}
                                  className="flex items-center gap-2 text-muted-foreground hover:text-primary transition-colors"
                                >
                                  <Mail className="w-4 h-4 shrink-0" />
                                  <span className="truncate">{member.email}</span>
                                </a>
                                <div className="flex items-center gap-2 text-muted-foreground">
                                  <Calendar className="w-4 h-4 shrink-0" />
                                  <span>
                                    Member since {member.created_at && !isNaN(new Date(member.created_at).getTime()) 
                                      ? format(new Date(member.created_at), 'MMM yyyy')
                                      : 'Unknown'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="flex items-center gap-2 shrink-0">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleAssignTask(member.id)}
                                className="hidden sm:flex"
                              >
                                <Plus className="w-4 h-4 mr-2" />
                                Assign Task
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleMessage(member.id)}
                                className="hidden sm:flex"
                              >
                                <MessageSquare className="w-4 h-4 mr-2" />
                                Message
                              </Button>
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="outline" size="icon" className="sm:hidden">
                                    <MoreVertical className="w-4 h-4" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end">
                                  <DropdownMenuItem onClick={() => handleAssignTask(member.id)}>
                                    <Plus className="w-4 h-4 mr-2" />
                                    Assign Task
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => handleMessage(member.id)}>
                                    <MessageSquare className="w-4 h-4 mr-2" />
                                    Message
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => (window.location.href = `mailto:${member.email}`)}>
                                    <Mail className="w-4 h-4 mr-2" />
                                    Email
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                          </div>

                          {/* Stats and Projects */}
                          <div className="flex flex-col sm:flex-row gap-4 mt-3">
                            {/* Stats */}
                            <div className="flex flex-wrap gap-4 text-sm">
                              <div className="flex items-center gap-2">
                                <CheckCircle2 className="w-4 h-4 text-success" />
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{stats.tasksCompleted}</span> completed
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Clock className="w-4 h-4 text-warning" />
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{stats.tasksInProgress}</span> in progress
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Video className="w-4 h-4 text-primary" />
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{stats.meetingsAttended}</span> meetings
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <FolderKanban className="w-4 h-4 text-muted-foreground" />
                                <span className="text-muted-foreground">
                                  <span className="font-medium text-foreground">{stats.projectsInvolved}</span> projects
                                </span>
                              </div>
                            </div>

                            {/* Projects */}
                            {memberProjects.length > 0 && (
                              <div className="flex-1">
                                <div className="flex flex-wrap gap-1.5">
                                  {memberProjects.map(project => (
                                    <Badge
                                      key={project.id}
                                      variant="outline"
                                      className="text-xs cursor-pointer hover:bg-accent"
                                      onClick={() => {
                                        setSelectedProjectId(project.id);
                                        setSearchParams({ view: 'project' }, { replace: true });
                                      }}
                                    >
                                      <div
                                        className="w-2 h-2 rounded-full mr-1.5"
                                        style={{ backgroundColor: project.color }}
                                      />
                                      {project.name}
                                    </Badge>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Create Task Dialog */}
      {createTaskDialog.open && (
        <CreateTaskDialog
          key={`${createTaskDialog.assigneeId}-${createTaskDialog.initialProjectId}-${createTaskDialog.initialMilestoneId}`}
          open={createTaskDialog.open}
          onOpenChange={(open) => {
            if (!open) {
              setCreateTaskDialog({ open: false, assigneeId: null });
            }
          }}
          initialAssigneeId={createTaskDialog.assigneeId || undefined}
          initialProjectId={createTaskDialog.initialProjectId}
          initialMilestoneId={createTaskDialog.initialMilestoneId}
        />
      )}
    </motion.div>
  );
}
