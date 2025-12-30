-- Add missing tables and columns for API endpoints
-- This migration adds: user_preferences, api_keys, user_presence tables
-- and missing columns to chat_messages table

-- ============================================================================
-- USER PREFERENCES
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_preferences (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  preferences JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_user_id ON public.user_preferences(user_id);

-- ============================================================================
-- API KEYS
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.api_keys (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  key_hash TEXT NOT NULL UNIQUE,
  key_prefix TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]'::JSONB,
  last_used_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user_id ON public.api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_key_hash ON public.api_keys(key_hash);

-- ============================================================================
-- USER PRESENCE
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.user_presence (
  user_id UUID NOT NULL PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'offline' CHECK (status IN ('online', 'offline', 'away', 'busy')),
  last_seen TIMESTAMP WITH TIME ZONE,
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_presence_status ON public.user_presence(status);
CREATE INDEX IF NOT EXISTS idx_user_presence_updated_at ON public.user_presence(updated_at DESC);

-- ============================================================================
-- UPDATE CHAT_MESSAGES TABLE
-- ============================================================================

-- Add missing columns to chat_messages table if they don't exist
DO $$ 
BEGIN
  -- Add channel_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'channel_id') THEN
    ALTER TABLE public.chat_messages ADD COLUMN channel_id UUID;
  END IF;

  -- Add recipient_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'recipient_id') THEN
    ALTER TABLE public.chat_messages ADD COLUMN recipient_id UUID REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;

  -- Add parent_message_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'parent_message_id') THEN
    ALTER TABLE public.chat_messages ADD COLUMN parent_message_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL;
  END IF;

  -- Add thread_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'thread_id') THEN
    ALTER TABLE public.chat_messages ADD COLUMN thread_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL;
  END IF;

  -- Add forwarded_from_id column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'forwarded_from_id') THEN
    ALTER TABLE public.chat_messages ADD COLUMN forwarded_from_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL;
  END IF;

  -- Add is_forwarded column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'is_forwarded') THEN
    ALTER TABLE public.chat_messages ADD COLUMN is_forwarded BOOLEAN NOT NULL DEFAULT false;
  END IF;

  -- Add reactions column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'reactions') THEN
    ALTER TABLE public.chat_messages ADD COLUMN reactions JSONB NOT NULL DEFAULT '{}'::JSONB;
  END IF;

  -- Add is_pinned column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'is_pinned') THEN
    ALTER TABLE public.chat_messages ADD COLUMN is_pinned BOOLEAN NOT NULL DEFAULT false;
  END IF;

  -- Add pinned_at column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'pinned_at') THEN
    ALTER TABLE public.chat_messages ADD COLUMN pinned_at TIMESTAMP WITH TIME ZONE;
  END IF;

  -- Add pinned_by column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'pinned_by') THEN
    ALTER TABLE public.chat_messages ADD COLUMN pinned_by UUID REFERENCES public.users(id) ON DELETE SET NULL;
  END IF;

  -- Add is_edited column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'is_edited') THEN
    ALTER TABLE public.chat_messages ADD COLUMN is_edited BOOLEAN NOT NULL DEFAULT false;
  END IF;

  -- Add edited_at column
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns 
                 WHERE table_schema = 'public' 
                 AND table_name = 'chat_messages' 
                 AND column_name = 'edited_at') THEN
    ALTER TABLE public.chat_messages ADD COLUMN edited_at TIMESTAMP WITH TIME ZONE;
  END IF;
END $$;

-- Add indexes for new columns
CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_id ON public.chat_messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_recipient_id ON public.chat_messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_parent_message_id ON public.chat_messages(parent_message_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_id ON public.chat_messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_is_pinned ON public.chat_messages(is_pinned);

-- Add foreign key constraint for user_id if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_schema = 'public' 
    AND table_name = 'chat_messages' 
    AND constraint_name = 'chat_messages_user_id_fkey'
  ) THEN
    ALTER TABLE public.chat_messages 
    ADD CONSTRAINT chat_messages_user_id_fkey 
    FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
  END IF;
END $$;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Create trigger for user_preferences updated_at
DROP TRIGGER IF EXISTS update_user_preferences_updated_at ON public.user_preferences;
CREATE TRIGGER update_user_preferences_updated_at 
  BEFORE UPDATE ON public.user_preferences 
  FOR EACH ROW 
  EXECUTE FUNCTION public.update_updated_at_column();

-- ============================================================================
-- COMMENTS
-- ============================================================================

COMMENT ON TABLE public.user_preferences IS 'User preferences and settings';
COMMENT ON TABLE public.api_keys IS 'API keys for user authentication';
COMMENT ON TABLE public.user_presence IS 'User online/offline presence status';

