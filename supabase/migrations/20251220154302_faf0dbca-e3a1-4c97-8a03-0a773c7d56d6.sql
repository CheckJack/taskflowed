-- Create project_budgets table for budget/cost tracking
CREATE TABLE public.project_budgets (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  amount NUMERIC NOT NULL DEFAULT 0,
  spent NUMERIC NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'USD',
  notes TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.project_budgets ENABLE ROW LEVEL SECURITY;

-- RLS policies
CREATE POLICY "Users can view all project budgets"
ON public.project_budgets FOR SELECT
USING (true);

CREATE POLICY "Users can create project budgets"
ON public.project_budgets FOR INSERT
WITH CHECK (auth.uid() = created_by);

CREATE POLICY "Users can update project budgets"
ON public.project_budgets FOR UPDATE
USING (auth.uid() = created_by);

CREATE POLICY "Users can delete own project budgets"
ON public.project_budgets FOR DELETE
USING (auth.uid() = created_by);

-- Create trigger for updated_at
CREATE TRIGGER update_project_budgets_updated_at
BEFORE UPDATE ON public.project_budgets
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();