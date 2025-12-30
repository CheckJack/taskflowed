import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  ArrowLeft,
  Calendar,
  Clock,
  Users,
  Video,
  FileText,
  Image as ImageIcon,
  Upload,
  Download,
  Trash2,
  Save,
  Play,
  Square,
  MessageSquare,
} from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import { JitsiMeeting } from './JitsiMeeting';
import { DraggableCard } from './DraggableCard';
import { RichTextEditor } from './RichTextEditor';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';

export function MeetingDetailView() {
  const { meetingId } = useParams<{ meetingId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const {
    getMeetingById,
    startMeeting,
    finishMeeting,
    meetingNotes,
    meetingDocuments,
    meetingParticipants,
    users,
    projects,
    currentUser,
    addMeetingNote,
    updateMeetingNote,
    uploadMeetingDocument,
    deleteMeetingDocument,
  } = useApp();

  const meeting = meetingId ? getMeetingById(meetingId) : undefined;
  const [activeTab, setActiveTab] = useState('notes');
  const [noteContent, setNoteContent] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [openWindows, setOpenWindows] = useState<{
    notes: boolean;
    whiteboard: boolean;
    documents: boolean;
  }>({
    notes: false,
    whiteboard: false,
    documents: false,
  });
  const [windowPositions, setWindowPositions] = useState<{
    notes: { x: number; y: number };
    whiteboard: { x: number; y: number };
    documents: { x: number; y: number };
  }>({
    notes: { x: 100, y: 100 },
    whiteboard: { x: 150, y: 150 },
    documents: { x: 200, y: 200 },
  });
  const [windowSizes, setWindowSizes] = useState<{
    notes: { width: number; height: number };
    whiteboard: { width: number; height: number };
    documents: { width: number; height: number };
  }>({
    notes: { width: 600, height: 550 },
    whiteboard: { width: 600, height: 550 },
    documents: { width: 600, height: 550 },
  });

  useEffect(() => {
    if (meeting) {
      // Load existing note if available
      const existingNote = meetingNotes.find(n => n.meetingId === meeting.id);
      if (existingNote && existingNote.content) {
        // Ensure content is set, even if it's just whitespace
        const content = existingNote.content.trim() || '<p></p>';
        setNoteContent(content);
      } else if (!existingNote) {
        // Only set empty if there's no note at all
        setNoteContent('<p></p>');
      }
    }
  }, [meeting?.id, meetingNotes]);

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

  if (!meeting) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="text-center py-12">
          <h2 className="text-xl sm:text-2xl font-bold mb-2">Meeting not found</h2>
          <Button onClick={() => navigate('/?view=meetings')} variant="outline">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Meetings
          </Button>
        </div>
      </div>
    );
  }

  const organizer = users.find(u => u.id === meeting.organizerId);
  const participants = meetingParticipants
    .filter(p => p.meetingId === meeting.id)
    .map(p => users.find(u => u.id === p.userId))
    .filter(Boolean);
  const project = meeting.projectId ? projects.find(p => p.id === meeting.projectId) : undefined;
  const meetingNote = meetingNotes.find(n => n.meetingId === meeting.id);
  const documents = meetingDocuments.filter(d => d.meetingId === meeting.id);

  const isOrganizer = currentUser?.id === meeting.organizerId;
  const canEdit = meeting.status === 'active' || (meeting.status === 'finished' && isOrganizer);
  const showJitsi = meeting.status === 'active';

  const handleStartMeeting = async () => {
    if (!isOrganizer) {
      toast({ variant: 'destructive', title: 'Error', description: 'Only the organizer can start the meeting' });
      return;
    }
    await startMeeting(meeting.id);
    // Keep current tab, video call will appear automatically
  };

  const handleFinishMeeting = async () => {
    if (!isOrganizer) {
      toast({ variant: 'destructive', title: 'Error', description: 'Only the organizer can finish the meeting' });
      return;
    }
    await finishMeeting(meeting.id);
  };

  const handleSaveNote = async () => {
    if (!noteContent.trim()) return;

    if (meetingNote) {
      await updateMeetingNote(meetingNote.id, noteContent);
    } else {
      await addMeetingNote(meeting.id, noteContent);
    }
    toast({ title: 'Note saved', description: 'Your meeting notes have been saved' });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
      if (!documentName.trim()) {
        setDocumentName(e.target.files[0].name);
      }
    }
  };

  const handleUploadDocument = async () => {
    if (!selectedFile || !documentName.trim()) {
      toast({ variant: 'destructive', title: 'Error', description: 'Please select a file and provide a document name' });
      return;
    }

    try {
      await uploadMeetingDocument(meeting.id, selectedFile, documentName.trim());
      setSelectedFile(null);
      setDocumentName('');
      toast({ title: 'Success', description: 'Document uploaded successfully' });
    } catch (error) {
      console.error('Upload error:', error);
    }
  };

  const handleDeleteDocument = async (documentId: string) => {
    if (confirm('Are you sure you want to delete this document?')) {
      await deleteMeetingDocument(documentId);
    }
  };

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

  const getDuration = () => {
    if (meeting.status === 'finished' && meeting.startedAt && meeting.endedAt) {
      const minutes = Math.round((meeting.endedAt.getTime() - meeting.startedAt.getTime()) / 60000);
      return `${minutes} minutes`;
    }
    if (meeting.status === 'active' && meeting.startedAt) {
      const minutes = Math.round((new Date().getTime() - meeting.startedAt.getTime()) / 60000);
      return `${minutes} minutes (ongoing)`;
    }
    return `${meeting.expectedDurationMinutes} minutes (scheduled)`;
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 lg:p-8 space-y-4 sm:space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="flex-1">
          <Button
            variant="ghost"
            onClick={() => navigate('/?view=meetings')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Meetings
          </Button>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-xl sm:text-2xl font-bold text-foreground">{meeting.title}</h1>
            <Badge className={getStatusColor(meeting.status)}>
              {meeting.status.charAt(0).toUpperCase() + meeting.status.slice(1)}
            </Badge>
          </div>
          {meeting.objective && (
            <p className="text-sm text-muted-foreground">{meeting.objective}</p>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:gap-4 mt-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                <Calendar className="w-3.5 h-3.5 text-primary" />
              </div>
              <span className="text-xs sm:text-sm">{format(meeting.scheduledAt, 'MMM d, yyyy')} at {format(meeting.scheduledAt, 'h:mm a')}</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-lg bg-warning/10 flex items-center justify-center shrink-0">
                <Clock className="w-3.5 h-3.5 text-warning" />
              </div>
              <span className="text-xs sm:text-sm">{getDuration()}</span>
            </div>
            {organizer && (
              <div className="flex items-center gap-2">
                <Avatar className="w-5 h-5 shrink-0">
                  <AvatarFallback className="text-xs">
                    {organizer.name.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="text-xs sm:text-sm">Organized by {organizer.name}</span>
              </div>
            )}
            {project && (
              <Badge variant="outline" className="text-xs">{project.name}</Badge>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          {meeting.status === 'scheduled' && isOrganizer && (
            <Button onClick={handleStartMeeting}>
              <Play className="w-4 h-4 mr-2" />
              Start Meeting
            </Button>
          )}
          {meeting.status === 'active' && isOrganizer && (
            <Button variant="destructive" onClick={handleFinishMeeting}>
              <Square className="w-4 h-4 mr-2" />
              Finish Meeting
            </Button>
          )}
        </div>
      </motion.div>

      {/* Participants */}
      {participants.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <div className="w-5 h-5 rounded-lg bg-success/10 flex items-center justify-center">
                  <Users className="w-3.5 h-3.5 text-success" />
                </div>
                Participants
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-3">
                {participants.map((participant) => (
                  participant && (
                    <div key={participant.id} className="flex items-center gap-2">
                      <Avatar>
                        <AvatarFallback>
                          {participant.name.substring(0, 2).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm">{participant.name}</span>
                    </div>
                  )
                ))}
              </div>
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Video Call - Always visible when meeting is active */}
      {showJitsi && (
        <motion.div variants={itemVariants}>
          <Card className="rounded-xl">
            <CardHeader>
              <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                <div className="w-5 h-5 rounded-lg bg-primary/10 flex items-center justify-center">
                  <Video className="w-3.5 h-3.5 text-primary" />
                </div>
                Video Call
              </CardTitle>
              <CardDescription className="text-sm">
                Room: {meeting.jitsiRoomName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <JitsiMeeting
                roomName={meeting.jitsiRoomName}
                serverUrl={meeting.jitsiServerUrl}
                userInfo={{
                  displayName: currentUser?.name || 'User',
                  email: currentUser?.email || '',
                }}
              />
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Show draggable windows for active meetings, tabs for finished/scheduled meetings */}
      {meeting.status === 'active' ? (
        <motion.div variants={itemVariants}>
          {/* Quick access buttons for draggable windows */}
          <div className="flex gap-2 flex-wrap">
            <Button
              variant={openWindows.notes ? "default" : "outline"}
              onClick={() => setOpenWindows(prev => ({ ...prev, notes: !prev.notes }))}
            >
              <FileText className="w-4 h-4 mr-2" />
              {openWindows.notes ? 'Close Notes' : 'Open Notes'}
            </Button>
            <Button
              variant={openWindows.whiteboard ? "default" : "outline"}
              onClick={() => setOpenWindows(prev => ({ ...prev, whiteboard: !prev.whiteboard }))}
            >
              <ImageIcon className="w-4 h-4 mr-2" />
              {openWindows.whiteboard ? 'Close Whiteboard' : 'Open Whiteboard'}
            </Button>
            <Button
              variant={openWindows.documents ? "default" : "outline"}
              onClick={() => setOpenWindows(prev => ({ ...prev, documents: !prev.documents }))}
            >
              <Upload className="w-4 h-4 mr-2" />
              {openWindows.documents ? 'Close Documents' : `Open Documents (${documents.length})`}
            </Button>
          </div>
        </motion.div>
      ) : (
        <motion.div variants={itemVariants}>
          {/* Tabs view for finished/scheduled meetings */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
            <TabsList>
              <TabsTrigger value="notes">
                <FileText className="w-4 h-4 mr-2" />
                Notes
              </TabsTrigger>
              <TabsTrigger value="whiteboard">
                <ImageIcon className="w-4 h-4 mr-2" />
                Whiteboard
              </TabsTrigger>
              <TabsTrigger value="documents">
                <Upload className="w-4 h-4 mr-2" />
                Documents ({documents.length})
              </TabsTrigger>
            </TabsList>

            <TabsContent value="notes" className="space-y-4">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle className="text-base sm:text-lg">Meeting Notes</CardTitle>
                  <CardDescription className="text-sm">
                    Take notes during the meeting. Notes are auto-saved.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <RichTextEditor
                    content={noteContent}
                    onChange={setNoteContent}
                    placeholder="Add your meeting notes here... Use the toolbar above to format your text."
                    editable={canEdit}
                    className="min-h-[400px]"
                  />
                  {canEdit && (
                    <div className="flex justify-end">
                      <Button onClick={handleSaveNote}>
                        <Save className="w-4 h-4 mr-2" />
                        Save Notes
                      </Button>
                    </div>
                  )}
                  {meetingNote && (
                    <div className="text-xs text-muted-foreground">
                      Last updated: {formatDistanceToNow(meetingNote.updatedAt, { addSuffix: true })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="whiteboard" className="space-y-4">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle className="text-base sm:text-lg">Whiteboard</CardTitle>
                  <CardDescription className="text-sm">
                    Collaborative whiteboard for drawing and sharing ideas
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="border-2 border-dashed rounded-lg p-12 text-center">
                    <ImageIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                    <p className="text-muted-foreground mb-2">
                      Whiteboard feature is not yet implemented.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      This feature would allow collaborative drawing, shapes, text, and image uploads during meetings.
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      For now, use the Notes tab to capture ideas and the Documents tab to share files.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="documents" className="space-y-4">
              <Card className="rounded-xl">
                <CardHeader>
                  <CardTitle className="text-base sm:text-lg">Documents</CardTitle>
                  <CardDescription className="text-sm">
                    Upload and manage meeting documents
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {canEdit && (
                    <div className="border rounded-lg p-4 space-y-4">
                      <div className="space-y-2">
                        <Label htmlFor="document-name-tab">Document Name</Label>
                        <Input
                          id="document-name-tab"
                          value={documentName}
                          onChange={(e) => setDocumentName(e.target.value)}
                          placeholder="e.g., Meeting Agenda"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="file-upload-tab">File</Label>
                        <Input
                          id="file-upload-tab"
                          type="file"
                          onChange={handleFileSelect}
                        />
                      </div>
                      <Button onClick={handleUploadDocument} disabled={!selectedFile || !documentName.trim()}>
                        <Upload className="w-4 h-4 mr-2" />
                        Upload Document
                      </Button>
                    </div>
                  )}

                  <div className="space-y-2">
                    {documents.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-8">
                        No documents uploaded yet
                      </p>
                    ) : (
                      documents.map((doc) => {
                        const uploader = users.find(u => u.id === doc.userId);
                        return (
                          <Card key={doc.id} className="rounded-xl">
                            <CardContent className="p-4">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                  <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center">
                                    <FileText className="w-5 h-5 text-muted-foreground" />
                                  </div>
                                  <div>
                                    <p className="font-medium">{doc.documentName}</p>
                                    <p className="text-sm text-muted-foreground">
                                      {doc.originalFileName} • {(doc.fileSize / 1024).toFixed(1)} KB
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                      Uploaded by {uploader?.name || 'Unknown'} • {format(doc.uploadedAt, 'MMM d, yyyy h:mm a')}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex gap-2">
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => window.open(doc.filePath, '_blank')}
                                  >
                                    <Download className="w-4 h-4 mr-2" />
                                    Download
                                  </Button>
                                  {canEdit && (
                                    <Button
                                      variant="destructive"
                                      size="sm"
                                      onClick={() => handleDeleteDocument(doc.id)}
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </Button>
                                  )}
                                </div>
                              </div>
                            </CardContent>
                          </Card>
                        );
                      })
                    )}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
              </Tabs>
        </motion.div>
      )}

      {/* Draggable Notes Window - Only for active meetings */}
      {meeting.status === 'active' && openWindows.notes && (
        <DraggableCard
          title="Meeting Notes"
          description="Take notes during the meeting. Notes are auto-saved."
          defaultPosition={windowPositions.notes}
          defaultSize={windowSizes.notes}
          onClose={() => setOpenWindows(prev => ({ ...prev, notes: false }))}
          onPositionChange={(pos) => setWindowPositions(prev => ({ ...prev, notes: pos }))}
          onSizeChange={(size) => setWindowSizes(prev => ({ ...prev, notes: size }))}
        >
          <div className="h-full flex flex-col min-h-0">
            <div className="flex-1 min-h-0 overflow-hidden">
              <RichTextEditor
                content={noteContent}
                onChange={setNoteContent}
                placeholder="Add your meeting notes here... Use the toolbar above to format your text."
                editable={canEdit}
                className="h-full"
              />
            </div>
            <div className="flex items-center justify-between pt-2 pb-1 border-t mt-2 flex-shrink-0">
              {meetingNote && (
                <div className="text-xs text-muted-foreground truncate pr-2">
                  Last updated: {formatDistanceToNow(meetingNote.updatedAt, { addSuffix: true })}
                </div>
              )}
              {canEdit && (
                <Button onClick={handleSaveNote} size="sm" className="flex-shrink-0">
                  <Save className="w-4 h-4 mr-2" />
                  Save Notes
                </Button>
              )}
            </div>
          </div>
        </DraggableCard>
      )}

      {/* Draggable Whiteboard Window - Only for active meetings */}
      {meeting.status === 'active' && openWindows.whiteboard && (
        <DraggableCard
          title="Whiteboard"
          description="Collaborative whiteboard for drawing and sharing ideas"
          defaultPosition={windowPositions.whiteboard}
          defaultSize={windowSizes.whiteboard}
          onClose={() => setOpenWindows(prev => ({ ...prev, whiteboard: false }))}
          onPositionChange={(pos) => setWindowPositions(prev => ({ ...prev, whiteboard: pos }))}
          onSizeChange={(size) => setWindowSizes(prev => ({ ...prev, whiteboard: size }))}
        >
          <div className="h-full flex items-center justify-center">
            <div className="border-2 border-dashed rounded-lg p-12 text-center">
              <ImageIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                Whiteboard feature coming soon. This will allow collaborative drawing, shapes, text, and image uploads.
              </p>
            </div>
          </div>
        </DraggableCard>
      )}

      {/* Draggable Documents Window - Only for active meetings */}
      {meeting.status === 'active' && openWindows.documents && (
        <DraggableCard
          title="Documents"
          description="Upload and manage meeting documents"
          defaultPosition={windowPositions.documents}
          defaultSize={windowSizes.documents}
          onClose={() => setOpenWindows(prev => ({ ...prev, documents: false }))}
          onPositionChange={(pos) => setWindowPositions(prev => ({ ...prev, documents: pos }))}
          onSizeChange={(size) => setWindowSizes(prev => ({ ...prev, documents: size }))}
        >
          <div className="h-full flex flex-col min-h-0">
            <div className="flex-1 min-h-0 overflow-y-auto space-y-4">
              {canEdit && (
                <div className="border rounded-lg p-4 space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="document-name">Document Name</Label>
                    <Input
                      id="document-name"
                      value={documentName}
                      onChange={(e) => setDocumentName(e.target.value)}
                      placeholder="e.g., Meeting Agenda"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="file-upload">File</Label>
                    <Input
                      id="file-upload"
                      type="file"
                      onChange={handleFileSelect}
                    />
                  </div>
                  <Button onClick={handleUploadDocument} disabled={!selectedFile || !documentName.trim()}>
                    <Upload className="w-4 h-4 mr-2" />
                    Upload Document
                  </Button>
                </div>
              )}

              <div className="space-y-2">
                {documents.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">
                    No documents uploaded yet
                  </p>
                ) : (
                  documents.map((doc) => {
                    const uploader = users.find(u => u.id === doc.userId);
                    return (
                      <Card key={doc.id} className="rounded-xl">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center">
                                <FileText className="w-5 h-5 text-muted-foreground" />
                              </div>
                              <div>
                                <p className="font-medium text-sm sm:text-base">{doc.documentName}</p>
                                <p className="text-xs sm:text-sm text-muted-foreground">
                                  {doc.originalFileName} • {(doc.fileSize / 1024).toFixed(1)} KB
                                </p>
                                <p className="text-xs text-muted-foreground">
                                  Uploaded by {uploader?.name || 'Unknown'} • {format(doc.uploadedAt, 'MMM d, yyyy h:mm a')}
                                </p>
                              </div>
                            </div>
                            <div className="flex gap-2">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => window.open(doc.filePath, '_blank')}
                              >
                                <Download className="w-4 h-4 mr-2" />
                                Download
                              </Button>
                              {canEdit && (
                                <Button
                                  variant="destructive"
                                  size="sm"
                                  onClick={() => handleDeleteDocument(doc.id)}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </DraggableCard>
      )}
    </motion.div>
  );
}

