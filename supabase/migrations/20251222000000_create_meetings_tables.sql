-- Create meetings table
CREATE TABLE public.meetings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  objective TEXT,
  scheduled_at TIMESTAMP WITH TIME ZONE NOT NULL,
  expected_duration_minutes INTEGER NOT NULL DEFAULT 60,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'active', 'finished')),
  organizer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  jitsi_room_name TEXT NOT NULL UNIQUE,
  jitsi_server_url TEXT,
  started_at TIMESTAMP WITH TIME ZONE,
  ended_at TIMESTAMP WITH TIME ZONE,
  whiteboard_snapshot_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create meeting_participants table (junction table)
CREATE TABLE public.meeting_participants (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  meeting_id UUID NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  is_required BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(meeting_id, user_id)
);

-- Create meeting_notes table
CREATE TABLE public.meeting_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  meeting_id UUID NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create meeting_documents table
CREATE TABLE public.meeting_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  meeting_id UUID NOT NULL REFERENCES public.meetings(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_name TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on all tables
ALTER TABLE public.meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_documents ENABLE ROW LEVEL SECURITY;

-- RLS policies for meetings
CREATE POLICY "Authenticated users can view all meetings" 
ON public.meetings FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can create meetings" 
ON public.meetings FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = organizer_id);

CREATE POLICY "Organizers can update meetings" 
ON public.meetings FOR UPDATE 
TO authenticated 
USING (auth.uid() = organizer_id);

CREATE POLICY "Organizers can delete meetings" 
ON public.meetings FOR DELETE 
TO authenticated 
USING (auth.uid() = organizer_id);

-- RLS policies for meeting_participants
CREATE POLICY "Authenticated users can view all meeting participants" 
ON public.meeting_participants FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Organizers can manage participants" 
ON public.meeting_participants FOR ALL 
TO authenticated 
USING (
  EXISTS (
    SELECT 1 FROM public.meetings 
    WHERE meetings.id = meeting_participants.meeting_id 
    AND meetings.organizer_id = auth.uid()
  )
);

-- RLS policies for meeting_notes
CREATE POLICY "Authenticated users can view meeting notes" 
ON public.meeting_notes FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can create meeting notes" 
ON public.meeting_notes FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own meeting notes" 
ON public.meeting_notes FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

-- RLS policies for meeting_documents
CREATE POLICY "Authenticated users can view meeting documents" 
ON public.meeting_documents FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can upload meeting documents" 
ON public.meeting_documents FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own meeting documents" 
ON public.meeting_documents FOR DELETE 
TO authenticated 
USING (auth.uid() = user_id);

-- Create triggers for automatic timestamp updates
CREATE TRIGGER update_meetings_updated_at 
BEFORE UPDATE ON public.meetings 
FOR EACH ROW 
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_meeting_notes_updated_at 
BEFORE UPDATE ON public.meeting_notes 
FOR EACH ROW 
EXECUTE FUNCTION public.update_updated_at_column();

-- Create index for faster queries
CREATE INDEX idx_meetings_status ON public.meetings(status);
CREATE INDEX idx_meetings_scheduled_at ON public.meetings(scheduled_at);
CREATE INDEX idx_meeting_participants_meeting_id ON public.meeting_participants(meeting_id);
CREATE INDEX idx_meeting_notes_meeting_id ON public.meeting_notes(meeting_id);
CREATE INDEX idx_meeting_documents_meeting_id ON public.meeting_documents(meeting_id);

-- Enable realtime for meetings
ALTER PUBLICATION supabase_realtime ADD TABLE public.meetings;
ALTER PUBLICATION supabase_realtime ADD TABLE public.meeting_notes;
ALTER PUBLICATION supabase_realtime ADD TABLE public.meeting_documents;

