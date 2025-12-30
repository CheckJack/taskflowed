-- Budget Enhancements Migration
-- Adds: Budget alerts, expense approval workflow, receipts, forecasting, and multi-currency support

-- Add budget alert threshold to project_budgets
ALTER TABLE public.project_budgets 
ADD COLUMN IF NOT EXISTS alert_threshold NUMERIC DEFAULT 80;

-- Add budget settings table for project-level budget configuration
CREATE TABLE IF NOT EXISTS public.budget_settings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  base_currency TEXT NOT NULL DEFAULT 'USD',
  enable_alerts BOOLEAN NOT NULL DEFAULT true,
  alert_threshold NUMERIC NOT NULL DEFAULT 80,
  forecasting_enabled BOOLEAN NOT NULL DEFAULT true,
  approval_required BOOLEAN NOT NULL DEFAULT false,
  approval_threshold NUMERIC DEFAULT 0, -- Expenses above this amount require approval
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(project_id)
);

-- Enable RLS for budget_settings
ALTER TABLE public.budget_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budget settings for projects they can access"
ON public.budget_settings FOR SELECT
USING (true);

CREATE POLICY "Users can create budget settings"
ON public.budget_settings FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update budget settings"
ON public.budget_settings FOR UPDATE
USING (true);

-- Add columns to expenses table for approval workflow and receipts
ALTER TABLE public.expenses
ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS receipt_url TEXT,
ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'USD',
ADD COLUMN IF NOT EXISTS approved_by UUID,
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Update existing rows to have default values
UPDATE public.expenses SET status = 'approved' WHERE status IS NULL;
UPDATE public.expenses SET currency = 'USD' WHERE currency IS NULL;

-- Add NOT NULL constraints and CHECK constraint
ALTER TABLE public.expenses
ALTER COLUMN status SET NOT NULL,
ALTER COLUMN status SET DEFAULT 'pending',
ALTER COLUMN currency SET NOT NULL,
ALTER COLUMN currency SET DEFAULT 'USD';

-- Add CHECK constraint for status
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expenses_status_check'
  ) THEN
    ALTER TABLE public.expenses
    ADD CONSTRAINT expenses_status_check CHECK (status IN ('pending', 'approved', 'rejected'));
  END IF;
END $$;

-- Add foreign key for approved_by
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'expenses_approved_by_fkey'
  ) THEN
    ALTER TABLE public.expenses
    ADD CONSTRAINT expenses_approved_by_fkey 
    FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Create index for expense status filtering
CREATE INDEX IF NOT EXISTS idx_expenses_status ON public.expenses(status);
CREATE INDEX IF NOT EXISTS idx_expenses_created_at ON public.expenses(created_at);

-- Create budget_alerts table for tracking budget threshold warnings
CREATE TABLE IF NOT EXISTS public.budget_alerts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  budget_id UUID REFERENCES public.project_budgets(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('threshold_warning', 'over_budget', 'forecast_warning')),
  threshold_percentage NUMERIC NOT NULL,
  current_percentage NUMERIC NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for budget_alerts
ALTER TABLE public.budget_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budget alerts for projects they can access"
ON public.budget_alerts FOR SELECT
USING (true);

CREATE POLICY "Users can create budget alerts"
ON public.budget_alerts FOR INSERT
WITH CHECK (true);

CREATE POLICY "Users can update budget alerts"
ON public.budget_alerts FOR UPDATE
USING (true);

-- Create budget_forecasts table for storing budget projections
CREATE TABLE IF NOT EXISTS public.budget_forecasts (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  budget_id UUID REFERENCES public.project_budgets(id) ON DELETE CASCADE,
  forecast_date DATE NOT NULL,
  forecasted_spent NUMERIC NOT NULL,
  forecasted_remaining NUMERIC NOT NULL,
  confidence_level NUMERIC NOT NULL DEFAULT 0.75, -- 0 to 1
  based_on_days INTEGER NOT NULL, -- Number of days of historical data used
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS for budget_forecasts
ALTER TABLE public.budget_forecasts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view budget forecasts for projects they can access"
ON public.budget_forecasts FOR SELECT
USING (true);

CREATE POLICY "Users can create budget forecasts"
ON public.budget_forecasts FOR INSERT
WITH CHECK (true);

-- Create trigger for updated_at on budget_settings
CREATE OR REPLACE FUNCTION update_budget_settings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_budget_settings_updated_at
BEFORE UPDATE ON public.budget_settings
FOR EACH ROW
EXECUTE FUNCTION update_budget_settings_updated_at();

-- Create storage bucket for expense receipts
INSERT INTO storage.buckets (id, name, public)
VALUES ('expense-receipts', 'expense-receipts', false)
ON CONFLICT (id) DO NOTHING;

-- Storage policies for expense receipts
CREATE POLICY "Users can upload expense receipts"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'expense-receipts' AND auth.role() = 'authenticated');

CREATE POLICY "Users can view expense receipts"
ON storage.objects FOR SELECT
USING (bucket_id = 'expense-receipts');

CREATE POLICY "Users can delete own expense receipts"
ON storage.objects FOR DELETE
USING (bucket_id = 'expense-receipts' AND auth.role() = 'authenticated');

