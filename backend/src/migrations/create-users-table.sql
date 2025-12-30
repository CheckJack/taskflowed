-- Create users table for standalone authentication
-- This replaces Supabase's auth.users table

CREATE TABLE IF NOT EXISTS public.users (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  encrypted_password TEXT NOT NULL,
  email_confirmed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

-- Update profiles table to reference users table instead of auth.users
-- (This assumes profiles table already exists)
-- ALTER TABLE public.profiles 
--   DROP CONSTRAINT IF EXISTS profiles_id_fkey,
--   ADD CONSTRAINT profiles_id_fkey 
--   FOREIGN KEY (id) REFERENCES public.users(id) ON DELETE CASCADE;

-- Update projects table to reference users table
-- ALTER TABLE public.projects 
--   DROP CONSTRAINT IF EXISTS projects_user_id_fkey,
--   ADD CONSTRAINT projects_user_id_fkey 
--   FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;

-- Update other tables similarly...

