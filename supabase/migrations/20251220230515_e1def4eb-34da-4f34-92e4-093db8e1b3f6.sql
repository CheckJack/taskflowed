-- Allow all authenticated users to view projects, tasks, budgets, milestones, expenses, time_logs, activity_logs, and task_notes

-- Projects - all authenticated users can view
DROP POLICY IF EXISTS "Users can view own projects" ON public.projects;
CREATE POLICY "Authenticated users can view all projects" 
ON public.projects 
FOR SELECT 
TO authenticated
USING (true);

-- Milestones - all authenticated users can view
DROP POLICY IF EXISTS "Users can view milestones for own projects" ON public.milestones;
CREATE POLICY "Authenticated users can view all milestones" 
ON public.milestones 
FOR SELECT 
TO authenticated
USING (true);

-- Tasks - all authenticated users can view
DROP POLICY IF EXISTS "Users can view tasks for own projects" ON public.tasks;
CREATE POLICY "Authenticated users can view all tasks" 
ON public.tasks 
FOR SELECT 
TO authenticated
USING (true);

-- Expenses - all authenticated users can view
DROP POLICY IF EXISTS "Users can view own expenses" ON public.expenses;
CREATE POLICY "Authenticated users can view all expenses" 
ON public.expenses 
FOR SELECT 
TO authenticated
USING (true);

-- Time logs - all authenticated users can view
DROP POLICY IF EXISTS "Users can view own time logs" ON public.time_logs;
CREATE POLICY "Authenticated users can view all time logs" 
ON public.time_logs 
FOR SELECT 
TO authenticated
USING (true);

-- Project budgets - all authenticated users can view
DROP POLICY IF EXISTS "Users can view budgets for own projects" ON public.project_budgets;
CREATE POLICY "Authenticated users can view all project budgets" 
ON public.project_budgets 
FOR SELECT 
TO authenticated
USING (true);

-- Activity logs - all authenticated users can view
DROP POLICY IF EXISTS "Users can view own activity logs" ON public.activity_logs;
CREATE POLICY "Authenticated users can view all activity logs" 
ON public.activity_logs 
FOR SELECT 
TO authenticated
USING (true);

-- Task notes - all authenticated users can view
DROP POLICY IF EXISTS "Users can view notes for accessible tasks" ON public.task_notes;
CREATE POLICY "Authenticated users can view all task notes" 
ON public.task_notes 
FOR SELECT 
TO authenticated
USING (true);