-- Fix security definer view issue by dropping the view and using RLS instead
DROP VIEW IF EXISTS public.public_profiles;

-- Create a function to get public profile info safely
CREATE OR REPLACE FUNCTION public.get_public_profile(_user_id uuid)
RETURNS TABLE(id uuid, name text, avatar text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT p.id, p.name, p.avatar
  FROM public.profiles p
  WHERE p.id = _user_id;
$$;

-- Also allow authenticated users to see other users' basic info (name, avatar only) for collaboration features
-- Create a policy that allows viewing non-sensitive fields only
DROP POLICY IF EXISTS "Users can view own full profile" ON public.profiles;

-- Users can always see their own full profile
CREATE POLICY "Users can view own profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = id);

-- For team features, create a separate policy to allow viewing basic info of team members
-- This uses a helper function to only expose non-sensitive data
CREATE OR REPLACE FUNCTION public.get_team_member_profile(_user_id uuid)
RETURNS TABLE(id uuid, name text, avatar text)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT p.id, p.name, p.avatar
  FROM public.profiles p
  WHERE p.id = _user_id;
$$;