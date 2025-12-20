-- Create storage bucket for project resources
INSERT INTO storage.buckets (id, name, public)
VALUES ('project-resources', 'project-resources', true);

-- Create RLS policies for the storage bucket
CREATE POLICY "Anyone can view project resources"
ON storage.objects FOR SELECT
USING (bucket_id = 'project-resources');

CREATE POLICY "Authenticated users can upload project resources"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'project-resources' AND auth.role() = 'authenticated');

CREATE POLICY "Authenticated users can delete project resources"
ON storage.objects FOR DELETE
USING (bucket_id = 'project-resources' AND auth.role() = 'authenticated');

-- Create a table to track project resources metadata
CREATE TABLE public.project_resources (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_type TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.project_resources ENABLE ROW LEVEL SECURITY;

-- RLS policies for project_resources
CREATE POLICY "Anyone can view project resources metadata"
ON public.project_resources FOR SELECT
USING (true);

CREATE POLICY "Authenticated users can insert project resources"
ON public.project_resources FOR INSERT
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own project resources"
ON public.project_resources FOR DELETE
USING (auth.uid() = user_id);