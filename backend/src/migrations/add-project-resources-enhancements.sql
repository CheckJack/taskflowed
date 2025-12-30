-- Migration to add advanced features to project_resources
-- Features: File versioning, folders, permissions, comments, download tracking, metadata

-- Create project_resource_folders table for file organization
CREATE TABLE IF NOT EXISTS public.project_resource_folders (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  parent_folder_id UUID REFERENCES public.project_resource_folders(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_resource_folders_project_id ON public.project_resource_folders(project_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_folders_parent_folder_id ON public.project_resource_folders(parent_folder_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_folders_user_id ON public.project_resource_folders(user_id);

-- Add new columns to project_resources table
ALTER TABLE public.project_resources 
ADD COLUMN IF NOT EXISTS parent_folder_id UUID REFERENCES public.project_resource_folders(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS description TEXT,
ADD COLUMN IF NOT EXISTS tags TEXT[],
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::JSONB,
ADD COLUMN IF NOT EXISTS download_count INTEGER DEFAULT 0,
ADD COLUMN IF NOT EXISTS file_hash TEXT,
ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT now();

-- Create indexes for new columns
CREATE INDEX IF NOT EXISTS idx_project_resources_parent_folder_id ON public.project_resources(parent_folder_id);
CREATE INDEX IF NOT EXISTS idx_project_resources_tags ON public.project_resources USING GIN(tags);
CREATE INDEX IF NOT EXISTS idx_project_resources_metadata ON public.project_resources USING GIN(metadata);
CREATE INDEX IF NOT EXISTS idx_project_resources_file_name ON public.project_resources(file_name);
CREATE INDEX IF NOT EXISTS idx_project_resources_file_type ON public.project_resources(file_type);

-- Create project_resource_versions table for file versioning
CREATE TABLE IF NOT EXISTS public.project_resource_versions (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  resource_id UUID NOT NULL REFERENCES public.project_resources(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL,
  file_path TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  file_hash TEXT,
  change_description TEXT,
  created_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(resource_id, version_number)
);

CREATE INDEX IF NOT EXISTS idx_project_resource_versions_resource_id ON public.project_resource_versions(resource_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_versions_version_number ON public.project_resource_versions(version_number);

-- Add current_version_id to project_resources to track current version
ALTER TABLE public.project_resources 
ADD COLUMN IF NOT EXISTS current_version_id UUID REFERENCES public.project_resource_versions(id) ON DELETE SET NULL;

-- Create project_resource_sharing_permissions table
CREATE TABLE IF NOT EXISTS public.project_resource_sharing_permissions (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  resource_id UUID NOT NULL REFERENCES public.project_resources(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  permission_type TEXT NOT NULL DEFAULT 'view' CHECK (permission_type IN ('view', 'download', 'edit', 'delete')),
  granted_by UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  granted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE,
  UNIQUE(resource_id, user_id, permission_type)
);

CREATE INDEX IF NOT EXISTS idx_project_resource_sharing_permissions_resource_id ON public.project_resource_sharing_permissions(resource_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_sharing_permissions_user_id ON public.project_resource_sharing_permissions(user_id);

-- Create project_resource_comments table
CREATE TABLE IF NOT EXISTS public.project_resource_comments (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  resource_id UUID NOT NULL REFERENCES public.project_resources(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  parent_comment_id UUID REFERENCES public.project_resource_comments(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_project_resource_comments_resource_id ON public.project_resource_comments(resource_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_comments_user_id ON public.project_resource_comments(user_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_comments_parent_comment_id ON public.project_resource_comments(parent_comment_id);

-- Create project_resource_download_logs table for download tracking
CREATE TABLE IF NOT EXISTS public.project_resource_download_logs (
  id UUID NOT NULL DEFAULT uuid_generate_v4() PRIMARY KEY,
  resource_id UUID NOT NULL REFERENCES public.project_resources(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  version_id UUID REFERENCES public.project_resource_versions(id) ON DELETE SET NULL,
  downloaded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  ip_address TEXT,
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_project_resource_download_logs_resource_id ON public.project_resource_download_logs(resource_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_download_logs_user_id ON public.project_resource_download_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_project_resource_download_logs_downloaded_at ON public.project_resource_download_logs(downloaded_at DESC);

-- Create trigger to update updated_at column
CREATE OR REPLACE FUNCTION update_project_resources_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_project_resources_updated_at
BEFORE UPDATE ON public.project_resources
FOR EACH ROW
EXECUTE FUNCTION update_project_resources_updated_at();

-- Create trigger to update folder updated_at
CREATE OR REPLACE FUNCTION update_project_resource_folders_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_project_resource_folders_updated_at
BEFORE UPDATE ON public.project_resource_folders
FOR EACH ROW
EXECUTE FUNCTION update_project_resource_folders_updated_at();

-- Create trigger to update comment updated_at
CREATE OR REPLACE FUNCTION update_project_resource_comments_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_project_resource_comments_updated_at
BEFORE UPDATE ON public.project_resource_comments
FOR EACH ROW
EXECUTE FUNCTION update_project_resource_comments_updated_at();

-- Create function to increment download count
CREATE OR REPLACE FUNCTION increment_download_count()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE public.project_resources
  SET download_count = download_count + 1
  WHERE id = NEW.resource_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER increment_download_count_trigger
AFTER INSERT ON public.project_resource_download_logs
FOR EACH ROW
EXECUTE FUNCTION increment_download_count();

-- Create function to automatically create initial version
CREATE OR REPLACE FUNCTION create_initial_version()
RETURNS TRIGGER AS $$
DECLARE
  version_id UUID;
BEGIN
  -- Insert initial version
  INSERT INTO public.project_resource_versions (
    resource_id, version_number, file_path, file_size, file_hash, created_by
  ) VALUES (
    NEW.id, 1, NEW.file_path, NEW.file_size, NEW.file_hash, NEW.user_id
  ) RETURNING id INTO version_id;
  
  -- Update resource with current version
  UPDATE public.project_resources
  SET current_version_id = version_id
  WHERE id = NEW.id;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Note: We'll create initial versions for existing records in a separate migration
-- This trigger will only work for new records
