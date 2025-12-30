-- Create notes table for private and collaborative notes
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  is_private BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_created_at ON public.notes(created_at DESC);

-- Create note_collaborators table for collaborative notes
CREATE TABLE IF NOT EXISTS public.note_collaborators (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  can_edit BOOLEAN NOT NULL DEFAULT true,
  added_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  added_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  UNIQUE(note_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_note_collaborators_note_id ON public.note_collaborators(note_id);
CREATE INDEX IF NOT EXISTS idx_note_collaborators_user_id ON public.note_collaborators(user_id);

-- Create note_shares table for shared notes (read-only sharing)
CREATE TABLE IF NOT EXISTS public.note_shares (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  shared_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  shared_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  UNIQUE(note_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_note_shares_note_id ON public.note_shares(note_id);
CREATE INDEX IF NOT EXISTS idx_note_shares_user_id ON public.note_shares(user_id);

