-- Create credentials table for storing sensitive project information
CREATE TABLE public.project_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  username text,
  password text,
  url text,
  notes text,
  created_by uuid NOT NULL,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create access codes table
CREATE TABLE public.credential_access_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  created_by uuid NOT NULL,
  expires_at timestamp with time zone NOT NULL,
  used_by uuid,
  used_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Create table to track who has active access
CREATE TABLE public.credential_access_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  granted_at timestamp with time zone NOT NULL DEFAULT now(),
  expires_at timestamp with time zone NOT NULL,
  code_id uuid REFERENCES public.credential_access_codes(id) ON DELETE SET NULL
);

-- Admin designation table (only specific emails can generate codes)
CREATE TABLE public.credential_admins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Insert the admin email
INSERT INTO public.credential_admins (email) VALUES ('tiagocordeiro@uptnable.com');

-- Enable RLS on all tables
ALTER TABLE public.project_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_access_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_access_grants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.credential_admins ENABLE ROW LEVEL SECURITY;

-- Security definer function to check if user is credential admin
CREATE OR REPLACE FUNCTION public.is_credential_admin(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.credential_admins ca
    JOIN public.profiles p ON p.email = ca.email
    WHERE p.id = _user_id
  )
$$;

-- Security definer function to check if user has valid access to credentials
CREATE OR REPLACE FUNCTION public.has_credential_access(_user_id uuid, _project_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.credential_access_grants
    WHERE user_id = _user_id
    AND project_id = _project_id
    AND expires_at > now()
  ) OR public.is_credential_admin(_user_id)
$$;

-- RLS Policies for project_credentials
CREATE POLICY "Users with access can view credentials"
ON public.project_credentials FOR SELECT
USING (public.has_credential_access(auth.uid(), project_id));

CREATE POLICY "Admins can insert credentials"
ON public.project_credentials FOR INSERT
WITH CHECK (public.is_credential_admin(auth.uid()));

CREATE POLICY "Admins can update credentials"
ON public.project_credentials FOR UPDATE
USING (public.is_credential_admin(auth.uid()));

CREATE POLICY "Admins can delete credentials"
ON public.project_credentials FOR DELETE
USING (public.is_credential_admin(auth.uid()));

-- RLS Policies for credential_access_codes
CREATE POLICY "Admins can view access codes"
ON public.credential_access_codes FOR SELECT
USING (public.is_credential_admin(auth.uid()));

CREATE POLICY "Admins can create access codes"
ON public.credential_access_codes FOR INSERT
WITH CHECK (public.is_credential_admin(auth.uid()));

CREATE POLICY "Admins can delete access codes"
ON public.credential_access_codes FOR DELETE
USING (public.is_credential_admin(auth.uid()));

-- RLS Policies for credential_access_grants
CREATE POLICY "Users can view their own grants"
ON public.credential_access_grants FOR SELECT
USING (user_id = auth.uid() OR public.is_credential_admin(auth.uid()));

CREATE POLICY "System can create grants"
ON public.credential_access_grants FOR INSERT
WITH CHECK (true);

-- RLS Policies for credential_admins
CREATE POLICY "Anyone can view admins"
ON public.credential_admins FOR SELECT
USING (true);

-- Trigger for updated_at on credentials
CREATE TRIGGER update_project_credentials_updated_at
BEFORE UPDATE ON public.project_credentials
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();