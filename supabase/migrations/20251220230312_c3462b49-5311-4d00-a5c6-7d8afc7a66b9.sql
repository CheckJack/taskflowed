-- Fix security vulnerabilities

-- 1. Drop existing overly permissive policies on profiles
DROP POLICY IF EXISTS "Users can view all profiles" ON public.profiles;

-- 2. Create restrictive policy - users can only see their own full profile
-- Others can only see id, name, and avatar (no email, no password_hint)
CREATE POLICY "Users can view own full profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = id);

-- 3. Create a view for public profile info (without sensitive data)
CREATE OR REPLACE VIEW public.public_profiles AS
SELECT id, name, avatar
FROM public.profiles;

-- 4. Grant access to the view
GRANT SELECT ON public.public_profiles TO authenticated;
GRANT SELECT ON public.public_profiles TO anon;

-- 5. Fix projects policy - only owner can see their projects
DROP POLICY IF EXISTS "Users can view all projects" ON public.projects;

CREATE POLICY "Users can view own projects" 
ON public.projects 
FOR SELECT 
USING (auth.uid() = user_id);

-- 6. Fix milestones - only related to user's projects
DROP POLICY IF EXISTS "Users can view all milestones" ON public.milestones;

CREATE POLICY "Users can view milestones for own projects" 
ON public.milestones 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.projects 
    WHERE projects.id = milestones.project_id 
    AND projects.user_id = auth.uid()
  )
);

-- 7. Fix tasks - only related to user's projects
DROP POLICY IF EXISTS "Users can view all tasks" ON public.tasks;

CREATE POLICY "Users can view tasks for own projects" 
ON public.tasks 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.projects 
    WHERE projects.id = tasks.project_id 
    AND projects.user_id = auth.uid()
  )
);

-- 8. Fix expenses - only own expenses
DROP POLICY IF EXISTS "Users can view all expenses" ON public.expenses;

CREATE POLICY "Users can view own expenses" 
ON public.expenses 
FOR SELECT 
USING (auth.uid() = user_id);

-- 9. Fix time_logs - only own time logs
DROP POLICY IF EXISTS "Users can view all time logs" ON public.time_logs;

CREATE POLICY "Users can view own time logs" 
ON public.time_logs 
FOR SELECT 
USING (auth.uid() = user_id);

-- 10. Fix project_budgets - only for own projects
DROP POLICY IF EXISTS "Users can view all project budgets" ON public.project_budgets;

CREATE POLICY "Users can view budgets for own projects" 
ON public.project_budgets 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.projects 
    WHERE projects.id = project_budgets.project_id 
    AND projects.user_id = auth.uid()
  )
);

-- 11. Fix activity_logs - only own activity
DROP POLICY IF EXISTS "Users can view all activity logs" ON public.activity_logs;

CREATE POLICY "Users can view own activity logs" 
ON public.activity_logs 
FOR SELECT 
USING (auth.uid() = user_id);

-- 12. Fix task_notes - only for tasks user can access
DROP POLICY IF EXISTS "Users can view task notes" ON public.task_notes;

CREATE POLICY "Users can view notes for accessible tasks" 
ON public.task_notes 
FOR SELECT 
USING (
  EXISTS (
    SELECT 1 FROM public.tasks 
    JOIN public.projects ON projects.id = tasks.project_id
    WHERE tasks.id = task_notes.task_id 
    AND projects.user_id = auth.uid()
  )
);