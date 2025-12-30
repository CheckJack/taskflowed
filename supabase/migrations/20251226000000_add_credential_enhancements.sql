-- Add new columns to project_credentials table
ALTER TABLE public.project_credentials
  ADD COLUMN IF NOT EXISTS category TEXT DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS is_encrypted BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS encrypted_password TEXT,
  ADD COLUMN IF NOT EXISTS encryption_key_id TEXT;

-- Create credential categories table (for predefined categories)
CREATE TABLE IF NOT EXISTS public.credential_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  color TEXT DEFAULT '#3b82f6',
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id, name)
);

-- Create credential_shares table for secure credential sharing
CREATE TABLE IF NOT EXISTS public.credential_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID NOT NULL REFERENCES public.project_credentials(id) ON DELETE CASCADE,
  shared_with_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  shared_by_user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  permission TEXT NOT NULL DEFAULT 'view' CHECK (permission IN ('view', 'edit')),
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(credential_id, shared_with_user_id)
);

-- Create credential_access_logs table for tracking credential access
CREATE TABLE IF NOT EXISTS public.credential_access_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  credential_id UUID NOT NULL REFERENCES public.project_credentials(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('view', 'copy_password', 'copy_username', 'edit', 'delete', 'share', 'export', 'create')),
  ip_address TEXT,
  user_agent TEXT,
  accessed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on new tables
ALTER TABLE public.credential_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_access_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for credential_categories
CREATE POLICY "Users with project access can view categories"
ON public.credential_categories FOR SELECT
USING (
  EXISTS (
    SELECT 1 FROM public.projects p
    WHERE p.id = credential_categories.project_id
  )
);

CREATE POLICY "Admins can manage categories"
ON public.credential_categories FOR ALL
USING (public.is_credential_admin(auth.uid()));

-- RLS Policies for credential_shares
CREATE POLICY "Users can view shares they created or received"
ON public.credential_shares FOR SELECT
USING (
  shared_by_user_id = auth.uid() 
  OR shared_with_user_id = auth.uid()
  OR public.is_credential_admin(auth.uid())
);

CREATE POLICY "Users can create shares for credentials they own"
ON public.credential_shares FOR INSERT
WITH CHECK (
  shared_by_user_id = auth.uid()
  AND EXISTS (
    SELECT 1 FROM public.project_credentials pc
    WHERE pc.id = credential_id
    AND pc.created_by = auth.uid()
  )
);

CREATE POLICY "Users can update shares they created"
ON public.credential_shares FOR UPDATE
USING (shared_by_user_id = auth.uid());

CREATE POLICY "Users can delete shares they created or received"
ON public.credential_shares FOR DELETE
USING (
  shared_by_user_id = auth.uid() 
  OR shared_with_user_id = auth.uid()
  OR public.is_credential_admin(auth.uid())
);

-- RLS Policies for credential_access_logs
CREATE POLICY "Admins can view all access logs"
ON public.credential_access_logs FOR SELECT
USING (public.is_credential_admin(auth.uid()));

CREATE POLICY "Users can view their own access logs"
ON public.credential_access_logs FOR SELECT
USING (user_id = auth.uid());

CREATE POLICY "System can insert access logs"
ON public.credential_access_logs FOR INSERT
WITH CHECK (true);

-- Update project_credentials RLS to include shared credentials
DROP POLICY IF EXISTS "Users with access can view credentials" ON public.project_credentials;
CREATE POLICY "Users with access can view credentials"
ON public.project_credentials FOR SELECT
USING (
  public.has_credential_access(auth.uid(), project_id)
  OR EXISTS (
    SELECT 1 FROM public.credential_shares cs
    WHERE cs.credential_id = project_credentials.id
    AND cs.shared_with_user_id = auth.uid()
    AND (cs.expires_at IS NULL OR cs.expires_at > now())
  )
);

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_credential_shares_credential_id ON public.credential_shares(credential_id);
CREATE INDEX IF NOT EXISTS idx_credential_shares_shared_with ON public.credential_shares(shared_with_user_id);
CREATE INDEX IF NOT EXISTS idx_credential_access_logs_credential_id ON public.credential_access_logs(credential_id);
CREATE INDEX IF NOT EXISTS idx_credential_access_logs_user_id ON public.credential_access_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_credential_categories_project_id ON public.credential_categories(project_id);

-- Create function to log credential access
CREATE OR REPLACE FUNCTION public.log_credential_access(
  _credential_id UUID,
  _user_id UUID,
  _action TEXT,
  _ip_address TEXT DEFAULT NULL,
  _user_agent TEXT DEFAULT NULL
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _log_id UUID;
BEGIN
  INSERT INTO public.credential_access_logs (
    credential_id,
    user_id,
    action,
    ip_address,
    user_agent
  ) VALUES (
    _credential_id,
    _user_id,
    _action,
    _ip_address,
    _user_agent
  ) RETURNING id INTO _log_id;
  
  RETURN _log_id;
END;
$$;

