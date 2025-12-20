-- Add order column to tasks table for drag-and-drop reordering
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS "order" integer NOT NULL DEFAULT 0;

-- Create index for faster ordering queries
CREATE INDEX IF NOT EXISTS idx_tasks_order ON public.tasks("order");