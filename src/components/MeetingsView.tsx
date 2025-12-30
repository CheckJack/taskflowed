import { useState } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Plus, Calendar, Users, Clock, Video, ArrowRight } from 'lucide-react';
import { format, formatDistanceToNow, isPast, isFuture } from 'date-fns';
import { CreateMeetingDialog } from './CreateMeetingDialog';
import { useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function MeetingsView() {
  const { meetings, meetingParticipants, users, projects, currentUser } = useApp();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const navigate = useNavigate();

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled':
        return 'bg-blue-500';
      case 'active':
        return 'bg-green-500';
      case 'finished':
        return 'bg-red-500 text-white';
      default:
        return 'bg-gray-500';
    }
  };

  const getMeetingParticipants = (meetingId: string) => {
    return meetingParticipants
      .filter(p => p.meetingId === meetingId)
      .map(p => users.find(u => u.id === p.userId))
      .filter(Boolean);
  };

  const getDuration = (meeting: any) => {
    if (meeting.status === 'finished' && meeting.startedAt && meeting.endedAt) {
      const minutes = Math.round((meeting.endedAt.getTime() - meeting.startedAt.getTime()) / 60000);
      return `${minutes} min`;
    }
    return `${meeting.expectedDurationMinutes} min`;
  };

  const sortedMeetings = [...meetings].sort((a, b) => {
    if (a.status === 'active') return -1;
    if (b.status === 'active') return 1;
    if (a.status === 'scheduled' && b.status === 'finished') return -1;
    if (a.status === 'finished' && b.status === 'scheduled') return 1;
    return b.scheduledAt.getTime() - a.scheduledAt.getTime();
  });

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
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
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-foreground">Meetings</h1>
          <p className="text-sm text-muted-foreground mt-1">Schedule and manage team meetings</p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)}>
          <Plus className="w-4 h-4 mr-2" />
          Schedule Meeting
        </Button>
      </motion.div>

      {sortedMeetings.length === 0 ? (
        <motion.div variants={itemVariants}>
          <Card className="border-dashed border-border rounded-xl">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <div className="w-16 h-16 rounded-full bg-secondary flex items-center justify-center mb-4">
                <Video className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold text-foreground mb-2">No meetings scheduled</h3>
              <p className="text-sm text-muted-foreground mb-4 text-center">
                Schedule your first meeting to start collaborating with your team
              </p>
              <Button onClick={() => setShowCreateDialog(true)}>
                <Plus className="w-4 h-4 mr-2" />
                Schedule Meeting
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants} className="grid gap-4">
          {sortedMeetings.map((meeting) => {
            const organizer = users.find(u => u.id === meeting.organizerId);
            const participants = getMeetingParticipants(meeting.id);
            const project = meeting.projectId ? projects.find(p => p.id === meeting.projectId) : null;
            const isUpcoming = meeting.status === 'scheduled' && isFuture(meeting.scheduledAt);
            const isPastMeeting = meeting.status === 'finished' || (meeting.status === 'scheduled' && isPast(meeting.scheduledAt));

            return (
              <motion.div
                key={meeting.id}
                variants={itemVariants}
                whileHover={{ scale: 1.01 }}
              >
                <Card
                  className={cn(
                    'cursor-pointer hover:border-primary/50 transition-colors rounded-xl',
                    meeting.status === 'active' && 'ring-2 ring-green-500'
                  )}
                  onClick={() => navigate(`/meetings/${meeting.id}`)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <CardTitle className="text-base sm:text-lg">{meeting.title}</CardTitle>
                          <Badge className={getStatusColor(meeting.status)}>
                            {meeting.status.charAt(0).toUpperCase() + meeting.status.slice(1)}
                          </Badge>
                        </div>
                        {meeting.objective && (
                          <CardDescription className="text-sm mt-1">{meeting.objective}</CardDescription>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <div className="w-5 h-5 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                          <Calendar className="w-3.5 h-3.5 text-primary" />
                        </div>
                        <span className="text-xs sm:text-sm">
                          {format(meeting.scheduledAt, 'MMM d, yyyy')} at {format(meeting.scheduledAt, 'h:mm a')}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <div className="w-5 h-5 rounded-lg bg-warning/10 flex items-center justify-center shrink-0">
                          <Clock className="w-3.5 h-3.5 text-warning" />
                        </div>
                        <span className="text-xs sm:text-sm">{getDuration(meeting)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <div className="w-5 h-5 rounded-lg bg-success/10 flex items-center justify-center shrink-0">
                          <Users className="w-3.5 h-3.5 text-success" />
                        </div>
                        <span className="text-xs sm:text-sm">
                          {participants.length} participant{participants.length !== 1 ? 's' : ''}
                        </span>
                      </div>
                      {organizer && (
                        <div className="flex items-center gap-2 text-muted-foreground">
                          <Avatar className="w-5 h-5 shrink-0">
                            <AvatarFallback className="text-xs">
                              {organizer.name.substring(0, 2).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                          <span className="text-xs sm:text-sm">Organized by {organizer.name}</span>
                        </div>
                      )}
                    </div>
                    {project && (
                      <div className="mt-3">
                        <Badge variant="outline" className="text-xs">
                          {project.name}
                        </Badge>
                      </div>
                    )}
                    <div className="mt-4 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-5 h-5 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                          <Video className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                        <span className="text-xs text-muted-foreground font-mono">
                          {meeting.jitsiRoomName}
                        </span>
                      </div>
                      <Button variant="ghost" size="sm">
                        View Details
                        <ArrowRight className="w-4 h-4 ml-2" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      <CreateMeetingDialog
        open={showCreateDialog}
        onOpenChange={setShowCreateDialog}
      />
    </motion.div>
  );
}

