-- Migration: Add chat enhancements
-- Features: editing, reactions, threading, pinning, forwarding, channels, DMs, notifications

-- Add message editing fields
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS edited_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS is_edited BOOLEAN DEFAULT FALSE;

-- Add message reactions (JSONB to store emoji reactions)
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS reactions JSONB DEFAULT '{}'::JSONB;

-- Add message threading
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS parent_message_id UUID REFERENCES public.chat_messages(id) ON DELETE CASCADE,
ADD COLUMN IF NOT EXISTS thread_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL;

-- Add message pinning
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS is_pinned BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS pinned_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS pinned_by UUID;

-- Add message forwarding
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS forwarded_from_id UUID REFERENCES public.chat_messages(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS is_forwarded BOOLEAN DEFAULT FALSE;

-- Add chat channels/rooms support
CREATE TABLE IF NOT EXISTS public.chat_channels (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  type VARCHAR(50) NOT NULL DEFAULT 'public', -- 'public', 'private', 'direct'
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Add channel_id to messages
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS channel_id UUID REFERENCES public.chat_channels(id) ON DELETE CASCADE;

-- Add direct message support (recipient_id for DMs)
ALTER TABLE public.chat_messages 
ADD COLUMN IF NOT EXISTS recipient_id UUID;

-- Create channel members table
CREATE TABLE IF NOT EXISTS public.chat_channel_members (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  channel_id UUID NOT NULL REFERENCES public.chat_channels(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  joined_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(channel_id, user_id)
);

-- Create user presence table for online/offline status
CREATE TABLE IF NOT EXISTS public.user_presence (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  status VARCHAR(20) NOT NULL DEFAULT 'offline', -- 'online', 'offline', 'away', 'busy'
  last_seen TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create chat notification preferences table
CREATE TABLE IF NOT EXISTS public.chat_notification_preferences (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE,
  enabled BOOLEAN DEFAULT TRUE,
  sound_enabled BOOLEAN DEFAULT TRUE,
  desktop_enabled BOOLEAN DEFAULT TRUE,
  email_enabled BOOLEAN DEFAULT FALSE,
  mention_only BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_chat_messages_channel_id ON public.chat_messages(channel_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_parent_message_id ON public.chat_messages(parent_message_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread_id ON public.chat_messages(thread_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_is_pinned ON public.chat_messages(is_pinned) WHERE is_pinned = TRUE;
CREATE INDEX IF NOT EXISTS idx_chat_messages_recipient_id ON public.chat_messages(recipient_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created_at ON public.chat_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_channel_members_user_id ON public.chat_channel_members(user_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_user_id ON public.user_presence(user_id);
CREATE INDEX IF NOT EXISTS idx_user_presence_status ON public.user_presence(status);

-- Create default 'general' channel
INSERT INTO public.chat_channels (id, name, description, type, created_by)
SELECT 
  '00000000-0000-0000-0000-000000000001'::UUID,
  'General',
  'General team chat',
  'public',
  COALESCE((SELECT id FROM public.users LIMIT 1), '00000000-0000-0000-0000-000000000000'::UUID)
WHERE NOT EXISTS (
  SELECT 1 FROM public.chat_channels WHERE id = '00000000-0000-0000-0000-000000000001'::UUID
);

-- Update existing messages to have default channel
UPDATE public.chat_messages 
SET channel_id = '00000000-0000-0000-0000-000000000001'::UUID
WHERE channel_id IS NULL;
