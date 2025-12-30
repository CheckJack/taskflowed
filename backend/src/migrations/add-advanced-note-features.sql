-- Advanced Note Features Migration
-- This migration adds: versioning, linking, categories, encryption, reminders, attachments, comments, duplication, merging

-- ============================================================================
-- NOTE VERSIONING/HISTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_versions (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  change_summary TEXT,
  UNIQUE(note_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_note_versions_note_id ON public.note_versions(note_id);
CREATE INDEX IF NOT EXISTS idx_note_versions_created_at ON public.note_versions(created_at DESC);

-- Add current_version column to notes table
ALTER TABLE public.notes 
  ADD COLUMN IF NOT EXISTS current_version INTEGER NOT NULL DEFAULT 1;

-- ============================================================================
-- NOTE LINKING (WIKI-STYLE)
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_links (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  source_note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  target_note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  link_text TEXT, -- The text that was used to create the link (e.g., [[Note Title]])
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(source_note_id, target_note_id)
);

CREATE INDEX IF NOT EXISTS idx_note_links_source ON public.note_links(source_note_id);
CREATE INDEX IF NOT EXISTS idx_note_links_target ON public.note_links(target_note_id);

-- ============================================================================
-- NOTE CATEGORIES/FOLDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_categories (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  name TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  parent_category_id UUID REFERENCES public.note_categories(id) ON DELETE SET NULL,
  color TEXT,
  icon TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, name, parent_category_id)
);

CREATE INDEX IF NOT EXISTS idx_note_categories_user_id ON public.note_categories(user_id);
CREATE INDEX IF NOT EXISTS idx_note_categories_parent ON public.note_categories(parent_category_id);

-- Add category_id to notes table
ALTER TABLE public.notes 
  ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES public.note_categories(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_notes_category_id ON public.notes(category_id);

-- ============================================================================
-- NOTE ENCRYPTION
-- ============================================================================

-- Add encryption fields to notes table
ALTER TABLE public.notes 
  ADD COLUMN IF NOT EXISTS is_encrypted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS encryption_key_hash TEXT, -- Hash of the encryption key (for verification)
  ADD COLUMN IF NOT EXISTS encrypted_content TEXT; -- Encrypted content (when encrypted, content field is empty)

CREATE INDEX IF NOT EXISTS idx_notes_is_encrypted ON public.notes(is_encrypted);

-- ============================================================================
-- NOTE REMINDERS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_reminders (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reminder_date TIMESTAMP WITH TIME ZONE NOT NULL,
  reminder_message TEXT,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_note_reminders_note_id ON public.note_reminders(note_id);
CREATE INDEX IF NOT EXISTS idx_note_reminders_user_id ON public.note_reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_note_reminders_date ON public.note_reminders(reminder_date) WHERE is_completed = false;

-- ============================================================================
-- NOTE ATTACHMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_attachments (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  original_file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  uploaded_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  uploaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  description TEXT
);

CREATE INDEX IF NOT EXISTS idx_note_attachments_note_id ON public.note_attachments(note_id);
CREATE INDEX IF NOT EXISTS idx_note_attachments_uploaded_by ON public.note_attachments(uploaded_by);

-- ============================================================================
-- NOTE COMMENTS/THREADS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_comments (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES public.note_comments(id) ON DELETE CASCADE, -- For threaded comments
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  is_edited BOOLEAN NOT NULL DEFAULT false,
  is_deleted BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_note_comments_note_id ON public.note_comments(note_id);
CREATE INDEX IF NOT EXISTS idx_note_comments_user_id ON public.note_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_note_comments_parent ON public.note_comments(parent_comment_id);
CREATE INDEX IF NOT EXISTS idx_note_comments_created_at ON public.note_comments(created_at DESC);

-- ============================================================================
-- NOTE DUPLICATION TRACKING
-- ============================================================================

-- Add source_note_id to track if a note was duplicated from another
ALTER TABLE public.notes 
  ADD COLUMN IF NOT EXISTS source_note_id UUID REFERENCES public.notes(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS duplicated_at TIMESTAMP WITH TIME ZONE;

CREATE INDEX IF NOT EXISTS idx_notes_source_note_id ON public.notes(source_note_id);

-- ============================================================================
-- NOTE MERGING TRACKING
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.note_merges (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  target_note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  source_note_id UUID NOT NULL REFERENCES public.notes(id) ON DELETE CASCADE,
  merged_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  merged_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  merge_notes TEXT -- Notes about the merge
);

CREATE INDEX IF NOT EXISTS idx_note_merges_target ON public.note_merges(target_note_id);
CREATE INDEX IF NOT EXISTS idx_note_merges_source ON public.note_merges(source_note_id);

