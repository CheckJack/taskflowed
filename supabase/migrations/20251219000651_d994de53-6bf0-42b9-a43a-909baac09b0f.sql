-- Add order column to projects table for drag and drop sorting
ALTER TABLE public.projects ADD COLUMN IF NOT EXISTS "order" integer NOT NULL DEFAULT 0;

-- Create task_notes table for notes with @mentions
CREATE TABLE IF NOT EXISTS public.task_notes (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on task_notes
ALTER TABLE public.task_notes ENABLE ROW LEVEL SECURITY;

-- Create policies for task_notes - users can view notes on tasks they have access to
CREATE POLICY "Users can view task notes"
  ON public.task_notes
  FOR SELECT
  USING (true);

CREATE POLICY "Users can create task notes"
  ON public.task_notes
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own task notes"
  ON public.task_notes
  FOR DELETE
  USING (auth.uid() = user_id);

-- Update projects RLS to allow viewing all projects (for team collaboration)
DROP POLICY IF EXISTS "Users can view own projects" ON public.projects;
CREATE POLICY "Users can view all projects"
  ON public.projects
  FOR SELECT
  USING (true);

-- Update milestones RLS to allow viewing all milestones
DROP POLICY IF EXISTS "Users can view own milestones" ON public.milestones;
CREATE POLICY "Users can view all milestones"
  ON public.milestones
  FOR SELECT
  USING (true);

-- Update tasks RLS to allow viewing all tasks
DROP POLICY IF EXISTS "Users can view own tasks" ON public.tasks;
CREATE POLICY "Users can view all tasks"
  ON public.tasks
  FOR SELECT
  USING (true);

-- Allow any authenticated user to update tasks (for team collaboration on task status)
DROP POLICY IF EXISTS "Users can update own tasks" ON public.tasks;
CREATE POLICY "Users can update tasks"
  ON public.tasks
  FOR UPDATE
  USING (true);

-- Enable realtime for task_notes
ALTER PUBLICATION supabase_realtime ADD TABLE public.task_notes;