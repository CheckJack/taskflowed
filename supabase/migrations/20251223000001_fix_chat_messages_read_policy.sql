-- Fix RLS policy to allow users to update read_by field on any message
-- Drop the restrictive update policy
DROP POLICY IF EXISTS "Users can update own messages" ON public.chat_messages;

-- Allow users to update their own messages (for editing content, etc.)
CREATE POLICY "Users can update own messages"
ON public.chat_messages FOR UPDATE
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

-- Allow authenticated users to update read_by field on any message
-- This is needed so users can mark messages as read
-- We use a function to check that only read_by is being updated
CREATE POLICY "Users can mark messages as read"
ON public.chat_messages FOR UPDATE
USING (auth.role() = 'authenticated')
WITH CHECK (
  auth.role() = 'authenticated' AND
  -- Ensure user_id, content, media_url, and media_type are unchanged
  OLD.user_id = NEW.user_id AND
  (OLD.content IS NOT DISTINCT FROM NEW.content) AND
  (OLD.media_url IS NOT DISTINCT FROM NEW.media_url) AND
  (OLD.media_type IS NOT DISTINCT FROM NEW.media_type)
);

