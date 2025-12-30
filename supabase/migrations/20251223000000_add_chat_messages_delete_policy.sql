-- Add DELETE policy for chat messages
-- Allow authenticated users to delete messages (for cleanup purposes)
CREATE POLICY "Authenticated users can delete messages"
ON public.chat_messages FOR DELETE
USING (auth.role() = 'authenticated');

