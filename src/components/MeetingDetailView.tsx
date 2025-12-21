import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
  const [activeTab, setActiveTab] = useState('video');
  const [noteContent, setNoteContent] = useState('');
  const [documentName, setDocumentName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  useEffect(() => {
    if (meeting) {
      // Load existing note if available
      const existingNote = meetingNotes.find(n => n.meetingId === meeting.id);
      if (existingNote) {
        setNoteContent(existingNote.content);
      }
    }
  }, [meeting, meetingNotes]);

  if (!meeting) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <div className="text-center py-12">
          <h2 className="text-2xl font-bold mb-2">Meeting not found</h2>
          <Button onClick={() => navigate('/meetings')} variant="outline">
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
    setActiveTab('video');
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
        return 'bg-gray-500';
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
    <div className="p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <Button
            variant="ghost"
            onClick={() => navigate('/meetings')}
            className="mb-4"
          >
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Meetings
          </Button>
          <div className="flex items-center gap-3 mb-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{meeting.title}</h1>
            <Badge className={getStatusColor(meeting.status)}>
              {meeting.status.charAt(0).toUpperCase() + meeting.status.slice(1)}
            </Badge>
          </div>
          {meeting.objective && (
            <p className="text-muted-foreground">{meeting.objective}</p>
          )}
          <div className="flex flex-wrap items-center gap-4 mt-4 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" />
              <span>{format(meeting.scheduledAt, 'MMM d, yyyy')} at {format(meeting.scheduledAt, 'h:mm a')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4" />
              <span>{getDuration()}</span>
            </div>
            {organizer && (
              <div className="flex items-center gap-2">
                <Avatar className="w-5 h-5">
                  <AvatarFallback className="text-xs">
                    {organizer.name.substring(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span>Organized by {organizer.name}</span>
              </div>
            )}
            {project && (
              <Badge variant="outline">{project.name}</Badge>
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
      </div>

      {/* Participants */}
      {participants.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5" />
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
      )}

      {/* Main content tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          {showJitsi && (
            <TabsTrigger value="video">
              <Video className="w-4 h-4 mr-2" />
              Video Call
            </TabsTrigger>
          )}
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

        {showJitsi && (
          <TabsContent value="video" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Jitsi Meeting</CardTitle>
                <CardDescription>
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
          </TabsContent>
        )}

        <TabsContent value="notes" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Meeting Notes</CardTitle>
              <CardDescription>
                Take notes during the meeting. Notes are auto-saved.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Textarea
                value={noteContent}
                onChange={(e) => setNoteContent(e.target.value)}
                placeholder="Add your meeting notes here..."
                rows={15}
                disabled={!canEdit}
                className="font-mono text-sm"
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
          <Card>
            <CardHeader>
              <CardTitle>Whiteboard</CardTitle>
              <CardDescription>
                Collaborative whiteboard for drawing and sharing ideas
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="border-2 border-dashed rounded-lg p-12 text-center">
                <ImageIcon className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">
                  Whiteboard feature coming soon. This will allow collaborative drawing, shapes, text, and image uploads.
                </p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
              <CardDescription>
                Upload and manage meeting documents
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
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
                      <Card key={doc.id}>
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
    </div>
  );
}

