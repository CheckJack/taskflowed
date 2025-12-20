-- Add time tracking fields to tasks table
ALTER TABLE public.tasks 
ADD COLUMN IF NOT EXISTS estimated_hours numeric DEFAULT NULL,
ADD COLUMN IF NOT EXISTS actual_hours numeric DEFAULT 0;

-- Create time_logs table for detailed time tracking
CREATE TABLE IF NOT EXISTS public.time_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  task_id UUID NOT NULL REFERENCES public.tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  hours numeric NOT NULL,
  description text,
  logged_at timestamp with time zone NOT NULL DEFAULT now(),
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on time_logs
ALTER TABLE public.time_logs ENABLE ROW LEVEL SECURITY;

-- RLS policies for time_logs
CREATE POLICY "Users can view all time logs" 
ON public.time_logs 
FOR SELECT 
USING (true);

CREATE POLICY "Users can create time logs" 
ON public.time_logs 
FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own time logs" 
ON public.time_logs 
FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete own time logs" 
ON public.time_logs 
FOR DELETE 
USING (auth.uid() = user_id);