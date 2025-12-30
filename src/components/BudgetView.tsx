import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useApp } from '@/context/AppContext';
import { toast } from 'sonner';
import { 
  ArrowLeft, Wallet, Plus, Trash2, DollarSign, 
  TrendingDown, Receipt, Calendar, Edit2, Check, X, 
  AlertTriangle, TrendingUp, BarChart3, FileText, 
  Upload, Download, Settings, Eye, CheckCircle2, 
  XCircle, Clock, PieChart, LineChart, AlertCircle,
  FileImage
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart as RechartsLineChart, Line, 
  PieChart as RechartsPieChart, Pie, Cell, XAxis, YAxis, 
  CartesianGrid, Tooltip, ResponsiveContainer, Legend, 
  ComposedChart, Area, AreaChart
} from 'recharts';
import { formatCurrency, autoCategorizeExpense, convertCurrency, calculateForecast, checkBudgetThreshold } from '@/lib/budgetUtils';
import { format, subDays, addDays, startOfDay } from 'date-fns';

interface Expense {
  id: string;
  project_id: string;
  user_id: string;
  description: string;
  amount: number;
  category: string;
  currency?: string;
  status?: 'pending' | 'approved' | 'rejected';
  receipt_url?: string;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  created_at: string;
}

interface BudgetAlert {
  id: string;
  project_id: string;
  budget_id?: string;
  alert_type: 'threshold_warning' | 'over_budget' | 'forecast_warning';
  threshold_percentage: number;
  current_percentage: number;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface BudgetSettings {
  id: string;
  project_id: string;
  base_currency: string;
  enable_alerts: boolean;
  alert_threshold: number;
  forecasting_enabled: boolean;
  approval_required: boolean;
  approval_threshold: number;
}

const CATEGORIES = [
  { value: 'development', label: 'Development', color: 'hsl(168, 84%, 50%)' },
  { value: 'design', label: 'Design', color: 'hsl(280, 84%, 60%)' },
  { value: 'marketing', label: 'Marketing', color: 'hsl(38, 92%, 50%)' },
  { value: 'infrastructure', label: 'Infrastructure', color: 'hsl(200, 84%, 50%)' },
  { value: 'tools', label: 'Tools & Software', color: 'hsl(320, 84%, 50%)' },
  { value: 'personnel', label: 'Personnel', color: 'hsl(140, 60%, 45%)' },
  { value: 'other', label: 'Other', color: 'hsl(220, 14%, 50%)' },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD ($)', symbol: '$' },
  { value: 'EUR', label: 'EUR (€)', symbol: '€' },
  { value: 'GBP', label: 'GBP (£)', symbol: '£' },
  { value: 'BRL', label: 'BRL (R$)', symbol: 'R$' },
  { value: 'JPY', label: 'JPY (¥)', symbol: '¥' },
  { value: 'CAD', label: 'CAD (C$)', symbol: 'C$' },
  { value: 'AUD', label: 'AUD (A$)', symbol: 'A$' },
];

interface BudgetViewProps {
  projectId: string;
  onBack: () => void;
}

export function BudgetView({ projectId, onBack }: BudgetViewProps) {
  const { user } = useAuth();
  const { projects, refreshData } = useApp();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingBudget, setEditingBudget] = useState(false);
  const [budgetAmount, setBudgetAmount] = useState('');
  const [budgetCurrency, setBudgetCurrency] = useState('USD');
  const [budgetSettings, setBudgetSettings] = useState<BudgetSettings | null>(null);
  const [alerts, setAlerts] = useState<BudgetAlert[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [displayCurrency, setDisplayCurrency] = useState('USD');
  
  // Add expense form state
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('other');
  const [expenseCurrency, setExpenseCurrency] = useState('USD');
  const [expenseReceipt, setExpenseReceipt] = useState<File | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState<Expense | null>(null);

  const project = projects.find(p => p.id === projectId);

  useEffect(() => {
    if (projectId) {
      fetchExpenses();
      fetchBudget();
      fetchBudgetSettings();
      fetchAlerts();
    }
  }, [projectId]);

  const fetchBudget = async () => {
    const { data, error } = await supabase
      .from('projects')
      .select('budget_amount, budget_currency')
      .eq('id', projectId)
      .maybeSingle();

    if (data) {
      setBudgetAmount(data.budget_amount?.toString() || '0');
      setBudgetCurrency(data.budget_currency || 'USD');
      setDisplayCurrency(data.budget_currency || 'USD');
    }
  };

  const fetchBudgetSettings = async () => {
    const { data, error } = await supabase
      .from('budget_settings')
      .select('*')
      .eq('project_id', projectId)
      .maybeSingle();

    if (data) {
      setBudgetSettings(data);
    } else {
      // Create default settings
      const { data: newSettings } = await supabase
        .from('budget_settings')
        .insert({
          project_id: projectId,
          base_currency: budgetCurrency || 'USD',
          enable_alerts: true,
          alert_threshold: 80,
          forecasting_enabled: true,
          approval_required: false,
          approval_threshold: 0,
        })
        .select()
        .single();
      
      if (newSettings) {
        setBudgetSettings(newSettings);
      }
    }
  };

  const fetchAlerts = async () => {
    const { data, error } = await supabase
      .from('budget_alerts')
      .select('*')
      .eq('project_id', projectId)
      .eq('is_read', false)
      .order('created_at', { ascending: false });

    if (!error && data) {
      setAlerts(data);
    }
  };

  const fetchExpenses = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('expenses')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching expenses:', error);
      toast.error('Failed to load expenses');
    } else {
      setExpenses(data || []);
      checkAndCreateAlerts(data || []);
    }
    setLoading(false);
  };

  const checkAndCreateAlerts = async (expensesList: Expense[]) => {
    if (!budgetSettings?.enable_alerts) return;

    const totalSpent = expensesList
      .filter(e => e.status === 'approved' || !budgetSettings.approval_required)
      .reduce((sum, e) => {
        const amount = convertCurrency(e.amount, e.currency || 'USD', budgetCurrency);
        return sum + amount;
      }, 0);
    
    const totalBudget = parseFloat(budgetAmount) || 0;
    const threshold = checkBudgetThreshold(totalSpent, totalBudget, budgetSettings.alert_threshold);

    // Check if alert already exists
    const existingAlert = alerts.find(a => 
      a.alert_type === (threshold.exceeded ? 'over_budget' : 'threshold_warning')
    );

    if (!existingAlert && (threshold.warning || threshold.exceeded)) {
      const { error } = await supabase
        .from('budget_alerts')
        .insert({
          project_id: projectId,
          alert_type: threshold.exceeded ? 'over_budget' : 'threshold_warning',
          threshold_percentage: budgetSettings.alert_threshold,
          current_percentage: threshold.percentage,
          message: threshold.exceeded 
            ? `Budget exceeded by ${formatCurrency(Math.abs(totalBudget - totalSpent), budgetCurrency)}`
            : `Budget usage is at ${threshold.percentage.toFixed(1)}%`,
        });

      if (!error) {
        fetchAlerts();
      }
    }
  };

  const handleSaveBudget = async () => {
    const { error } = await supabase
      .from('projects')
      .update({ 
        budget_amount: parseFloat(budgetAmount) || 0,
        budget_currency: budgetCurrency 
      })
      .eq('id', projectId);

    if (error) {
      console.error('Error saving budget:', error);
      toast.error('Failed to save budget');
    } else {
      toast.success('Budget updated');
      setEditingBudget(false);
      refreshData();
      fetchBudget();
    }
  };

  const handleSaveSettings = async () => {
    if (!budgetSettings) return;

    const { error } = await supabase
      .from('budget_settings')
      .update(budgetSettings)
      .eq('id', budgetSettings.id);

    if (error) {
      console.error('Error saving settings:', error);
      toast.error('Failed to save settings');
    } else {
      toast.success('Settings saved');
      setShowSettings(false);
    }
  };

  const uploadReceipt = async (file: File): Promise<string | null> => {
    if (!user) return null;

    try {
      setUploadingReceipt(true);
      const fileExt = file.name.split('.').pop();
      const fileName = `${user.id}/${Date.now()}.${fileExt}`;
      
      const { error: uploadError } = await supabase.storage
        .from('expense-receipts')
        .upload(fileName, file);

      if (uploadError) {
        console.error('Upload error:', uploadError);
        toast.error('Failed to upload receipt');
        return null;
      }

      const { data } = supabase.storage
        .from('expense-receipts')
        .getPublicUrl(fileName);

      return data.publicUrl;
    } catch (error) {
      console.error('Error uploading receipt:', error);
      toast.error('Failed to upload receipt');
      return null;
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    let receiptUrl: string | null = null;
    if (expenseReceipt) {
      receiptUrl = await uploadReceipt(expenseReceipt);
      if (!receiptUrl) return;
    }

    const expenseData: any = {
      project_id: projectId,
      user_id: user.id,
      description: expenseDescription,
      amount: parseFloat(expenseAmount) || 0,
      category: expenseCategory,
      currency: expenseCurrency,
      receipt_url: receiptUrl,
      status: budgetSettings?.approval_required && parseFloat(expenseAmount) >= (budgetSettings.approval_threshold || 0) 
        ? 'pending' 
        : 'approved',
    };

    const { error } = await supabase
      .from('expenses')
      .insert(expenseData);

    if (error) {
      console.error('Error adding expense:', error);
      toast.error('Failed to add expense');
    } else {
      toast.success(budgetSettings?.approval_required ? 'Expense submitted for approval' : 'Expense added');
      setExpenseDescription('');
      setExpenseAmount('');
      setExpenseCategory('other');
      setExpenseCurrency('USD');
      setExpenseReceipt(null);
      setShowAddExpense(false);
      fetchExpenses();
    }
  };

  const handleDescriptionChange = (value: string) => {
    setExpenseDescription(value);
    // Auto-categorize based on description
    const category = autoCategorizeExpense(value);
    if (category !== 'other' || expenseCategory === 'other') {
      setExpenseCategory(category);
    }
  };

  const handleApproveExpense = async (expenseId: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('expenses')
      .update({
        status: 'approved',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
      })
      .eq('id', expenseId);

    if (error) {
      console.error('Error approving expense:', error);
      toast.error('Failed to approve expense');
    } else {
      toast.success('Expense approved');
      fetchExpenses();
    }
  };

  const handleRejectExpense = async (expenseId: string, reason: string) => {
    if (!user) return;

    const { error } = await supabase
      .from('expenses')
      .update({
        status: 'rejected',
        approved_by: user.id,
        approved_at: new Date().toISOString(),
        rejection_reason: reason,
      })
      .eq('id', expenseId);

    if (error) {
      console.error('Error rejecting expense:', error);
      toast.error('Failed to reject expense');
    } else {
      toast.success('Expense rejected');
      fetchExpenses();
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    const expense = expenses.find(e => e.id === expenseId);
    if (expense?.receipt_url) {
      // Delete receipt from storage
      const fileName = expense.receipt_url.split('/').pop();
      if (fileName) {
        await supabase.storage
          .from('expense-receipts')
          .remove([`${expense.user_id}/${fileName}`]);
      }
    }

    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', expenseId);

    if (error) {
      console.error('Error deleting expense:', error);
      toast.error('Failed to delete expense');
    } else {
      toast.success('Expense deleted');
      fetchExpenses();
    }
  };

  const getCategoryLabel = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.label || cat;
  };

  const getCategoryColor = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.color || 'hsl(220, 14%, 50%)';
  };

  // Calculate totals with currency conversion
  const totalBudget = parseFloat(budgetAmount) || 0;
  const approvedExpenses = expenses.filter(e => e.status === 'approved' || !budgetSettings?.approval_required);
  const totalSpent = approvedExpenses.reduce((sum, e) => {
    const amount = convertCurrency(e.amount, e.currency || 'USD', displayCurrency);
    return sum + amount;
  }, 0);
  const remaining = convertCurrency(totalBudget, budgetCurrency, displayCurrency) - totalSpent;
  const percentageUsed = totalBudget > 0 
    ? (convertCurrency(totalSpent, displayCurrency, budgetCurrency) / totalBudget) * 100 
    : 0;

  // Budget vs actual chart data
  const chartData = useMemo(() => {
    const last30Days = Array.from({ length: 30 }, (_, i) => {
      const date = subDays(new Date(), 29 - i);
      const dayStart = startOfDay(date);
      const dayExpenses = approvedExpenses.filter(e => {
        const expenseDate = startOfDay(new Date(e.created_at));
        return expenseDate.getTime() === dayStart.getTime();
      });
      const dayTotal = dayExpenses.reduce((sum, e) => {
        return sum + convertCurrency(e.amount, e.currency || 'USD', displayCurrency);
      }, 0);
      const dailyBudget = convertCurrency(totalBudget, budgetCurrency, displayCurrency) / 30;
      
      return {
        date: format(date, 'MMM dd'),
        budget: dailyBudget,
        actual: dayTotal,
        cumulativeBudget: dailyBudget * (i + 1),
        cumulativeActual: dayExpenses.length > 0 
          ? approvedExpenses
              .filter(e => startOfDay(new Date(e.created_at)).getTime() <= dayStart.getTime())
              .reduce((sum, e) => sum + convertCurrency(e.amount, e.currency || 'USD', displayCurrency), 0)
          : 0,
      };
    });
    return last30Days;
  }, [expenses, totalBudget, budgetCurrency, displayCurrency]);

  // Category breakdown for pie chart
  const categoryData = useMemo(() => {
    return CATEGORIES.map(cat => {
      const categoryExpenses = approvedExpenses.filter(e => e.category === cat.value);
      const total = categoryExpenses.reduce((sum, e) => {
        return sum + convertCurrency(e.amount, e.currency || 'USD', displayCurrency);
      }, 0);
      return {
        name: cat.label,
        value: total,
        color: cat.color,
      };
    }).filter(item => item.value > 0);
  }, [expenses, displayCurrency]);

  // Forecast data
  const forecastData = useMemo(() => {
    if (!budgetSettings?.forecasting_enabled || expenses.length === 0) return null;

    const historicalData = approvedExpenses.map(e => ({
      date: new Date(e.created_at),
      amount: convertCurrency(e.amount, e.currency || 'USD', budgetCurrency),
    }));

    // Use a 90-day forecast period if no project end date is available
    const projectEndDate = addDays(new Date(), 90);
    const forecast = calculateForecast(historicalData, projectEndDate);
    
    return {
      forecasted: forecast.forecasted,
      confidence: forecast.confidence,
      remaining: convertCurrency(totalBudget, budgetCurrency, displayCurrency) - forecast.forecasted,
    };
  }, [expenses, totalBudget, budgetCurrency, displayCurrency, project, budgetSettings]);

  // Generate report
  const generateReport = () => {
    const report = {
      project: project?.name,
      budget: formatCurrency(convertCurrency(totalBudget, budgetCurrency, displayCurrency), displayCurrency),
      spent: formatCurrency(totalSpent, displayCurrency),
      remaining: formatCurrency(remaining, displayCurrency),
      percentageUsed: percentageUsed.toFixed(1) + '%',
      expenses: expenses.map(e => ({
        description: e.description,
        amount: formatCurrency(convertCurrency(e.amount, e.currency || 'USD', displayCurrency), displayCurrency),
        category: getCategoryLabel(e.category),
        status: e.status || 'approved',
        date: format(new Date(e.created_at), 'MMM dd, yyyy'),
      })),
      generatedAt: format(new Date(), 'MMM dd, yyyy HH:mm'),
    };

    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `budget-report-${projectId}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report downloaded');
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  const threshold = checkBudgetThreshold(convertCurrency(totalSpent, displayCurrency, budgetCurrency), totalBudget, budgetSettings?.alert_threshold || 80);

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/20">
              <Wallet className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-bold text-foreground">Budget</h1>
              <p className="text-sm text-muted-foreground">{project?.name}</p>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => setShowSettings(true)}>
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </Button>
          <Button variant="outline" size="sm" onClick={generateReport}>
            <Download className="w-4 h-4 mr-2" />
            Report
          </Button>
        </div>
      </motion.div>

      {/* Alerts */}
      {alerts.length > 0 && (
        <motion.div variants={itemVariants}>
          <div className="bg-warning/10 border border-warning/20 rounded-xl p-4 space-y-2">
            {alerts.map(alert => (
              <div key={alert.id} className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-warning" />
                <div className="flex-1">
                  <p className="font-medium">{alert.message}</p>
                  <p className="text-sm text-muted-foreground">
                    {format(new Date(alert.created_at), 'MMM dd, yyyy HH:mm')}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await supabase
                      .from('budget_alerts')
                      .update({ is_read: true })
                      .eq('id', alert.id);
                    fetchAlerts();
                  }}
                >
                  Dismiss
                </Button>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Main Budget Card */}
      <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Budget Overview</h2>
          <div className="flex items-center gap-2">
            <Select value={displayCurrency} onValueChange={setDisplayCurrency}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CURRENCIES.map(c => (
                  <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {!editingBudget ? (
              <Button variant="ghost" size="sm" onClick={() => setEditingBudget(true)}>
                <Edit2 className="w-4 h-4 mr-2" />
                Edit
              </Button>
            ) : (
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setEditingBudget(false)}>
                  <X className="w-4 h-4" />
                </Button>
                <Button size="sm" onClick={handleSaveBudget}>
                  <Check className="w-4 h-4 mr-2" />
                  Save
                </Button>
              </div>
            )}
          </div>
        </div>

        {editingBudget ? (
          <div className="flex gap-4 items-end">
            <div className="flex-1">
              <Label>Budget Amount</Label>
              <Input
                type="number"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                placeholder="Enter budget amount"
              />
            </div>
            <div className="w-32">
              <Label>Currency</Label>
              <Select value={budgetCurrency} onValueChange={setBudgetCurrency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map(c => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className={`text-4xl font-bold ${remaining >= 0 ? 'text-foreground' : 'text-destructive'}`}>
              {formatCurrency(remaining, displayCurrency)}
            </div>
            
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Spent: {formatCurrency(totalSpent, displayCurrency)}</span>
                <span className="text-muted-foreground">Budget: {formatCurrency(convertCurrency(totalBudget, budgetCurrency, displayCurrency), displayCurrency)}</span>
              </div>
              <div className="relative h-3 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${
                    threshold.exceeded ? 'bg-destructive' : threshold.warning ? 'bg-warning' : 'bg-primary'
                  }`}
                  style={{ width: `${Math.min(percentageUsed, 100)}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-center text-sm text-muted-foreground">
                  {percentageUsed.toFixed(1)}% used
                </span>
                {forecastData && (
                  <span className="text-xs text-muted-foreground">
                    Forecast: {formatCurrency(forecastData.forecasted, displayCurrency)} 
                    ({Math.round(forecastData.confidence * 100)}% confidence)
                  </span>
                )}
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">
            <BarChart3 className="w-4 h-4 mr-2" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="expenses">
            <Receipt className="w-4 h-4 mr-2" />
            Expenses
          </TabsTrigger>
          <TabsTrigger value="charts">
            <LineChart className="w-4 h-4 mr-2" />
            Charts
          </TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          {/* Stats Cards */}
          <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <TrendingDown className="w-4 h-4 text-destructive" />
                <span className="text-sm text-muted-foreground">Total Spent</span>
              </div>
              <p className="text-xl font-bold text-foreground">{formatCurrency(totalSpent, displayCurrency)}</p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Wallet className={`w-4 h-4 ${remaining >= 0 ? 'text-success' : 'text-destructive'}`} />
                <span className="text-sm text-muted-foreground">Remaining</span>
              </div>
              <p className={`text-xl font-bold ${remaining >= 0 ? 'text-success' : 'text-destructive'}`}>
                {formatCurrency(Math.abs(remaining), displayCurrency)}
              </p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <Receipt className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">Expenses</span>
              </div>
              <p className="text-xl font-bold text-foreground">{expenses.length}</p>
              <p className="text-xs text-muted-foreground mt-1">
                {expenses.filter(e => e.status === 'pending').length} pending
              </p>
            </div>
            <div className="bg-card border border-border rounded-xl p-4">
              <div className="flex items-center gap-2 mb-2">
                <DollarSign className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground">Avg Expense</span>
              </div>
              <p className="text-xl font-bold text-foreground">
                {formatCurrency(approvedExpenses.length > 0 ? totalSpent / approvedExpenses.length : 0, displayCurrency)}
              </p>
            </div>
          </motion.div>

          {/* Quick Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Budget vs Actual Chart */}
            <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
              <h3 className="font-semibold mb-4">Budget vs Actual (30 Days)</h3>
              <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" dataKey="cumulativeBudget" fill="#8884d8" fillOpacity={0.3} stroke="#8884d8" name="Budget" />
                  <Line type="monotone" dataKey="cumulativeActual" stroke="#82ca9d" strokeWidth={2} name="Actual" />
                </ComposedChart>
              </ResponsiveContainer>
            </motion.div>

            {/* Category Breakdown */}
            <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
              <h3 className="font-semibold mb-4">Spending by Category</h3>
              {categoryData.length > 0 ? (
                <ResponsiveContainer width="100%" height={300}>
                  <RechartsPieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </RechartsPieChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex items-center justify-center h-[300px] text-muted-foreground">
                  No data available
                </div>
              )}
            </motion.div>
          </div>
        </TabsContent>

        {/* Expenses Tab */}
        <TabsContent value="expenses" className="space-y-4">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold">Expenses</h2>
              <Button size="sm" onClick={() => setShowAddExpense(!showAddExpense)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Expense
              </Button>
            </div>

            <AnimatePresence>
              {showAddExpense && (
                <motion.form
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  onSubmit={handleAddExpense}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 pb-6 border-b border-border"
                >
                  <div className="sm:col-span-2">
                    <Label>Description *</Label>
                    <Input
                      value={expenseDescription}
                      onChange={(e) => handleDescriptionChange(e.target.value)}
                      placeholder="What was this expense for? (auto-categorizes)"
                      required
                    />
                  </div>
                  <div>
                    <Label>Amount *</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      placeholder="0.00"
                      required
                    />
                  </div>
                  <div>
                    <Label>Currency</Label>
                    <Select value={expenseCurrency} onValueChange={setExpenseCurrency}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CURRENCIES.map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Category</Label>
                    <Select value={expenseCategory} onValueChange={setExpenseCategory}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {CATEGORIES.map(c => (
                          <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Receipt (Optional)</Label>
                    <Input
                      type="file"
                      accept="image/*,application/pdf"
                      onChange={(e) => setExpenseReceipt(e.target.files?.[0] || null)}
                      className="cursor-pointer"
                    />
                  </div>
                  <div className="sm:col-span-2 flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setShowAddExpense(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" disabled={uploadingReceipt}>
                      {uploadingReceipt ? 'Uploading...' : 'Add Expense'}
                    </Button>
                  </div>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Expenses List */}
            {loading ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
              </div>
            ) : expenses.length === 0 ? (
              <div className="text-center py-8">
                <Receipt className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
                <p className="text-muted-foreground">No expenses recorded yet</p>
                <p className="text-sm text-muted-foreground mt-1">Add your first expense to start tracking</p>
              </div>
            ) : (
              <ScrollArea className="h-[500px]">
                <div className="space-y-2">
                  {expenses.map((expense) => {
                    const expenseAmountConverted = convertCurrency(expense.amount, expense.currency || 'USD', displayCurrency);
                    const statusColors = {
                      pending: 'bg-yellow-500/20 text-yellow-700 dark:text-yellow-400',
                      approved: 'bg-green-500/20 text-green-700 dark:text-green-400',
                      rejected: 'bg-red-500/20 text-red-700 dark:text-red-400',
                    };
                    
                    return (
                      <motion.div
                        key={expense.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center gap-4 p-3 bg-muted/30 rounded-lg hover:bg-muted/50 transition-colors group"
                      >
                        <div 
                          className="w-2 h-8 rounded-full shrink-0" 
                          style={{ backgroundColor: getCategoryColor(expense.category) }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-medium text-foreground truncate">{expense.description}</p>
                            {expense.status && (
                              <Badge className={statusColors[expense.status] || ''}>
                                {expense.status}
                              </Badge>
                            )}
                            {expense.receipt_url && (
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-6 w-6"
                                onClick={() => window.open(expense.receipt_url!, '_blank')}
                              >
                                <Eye className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{getCategoryLabel(expense.category)}</span>
                            <span>•</span>
                            <span>{format(new Date(expense.created_at), 'MMM dd, yyyy')}</span>
                            {expense.currency && expense.currency !== displayCurrency && (
                              <>
                                <span>•</span>
                                <span>{expense.currency}</span>
                              </>
                            )}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold text-destructive">
                            -{formatCurrency(expenseAmountConverted, displayCurrency)}
                          </p>
                        </div>
                        {expense.status === 'pending' && user && (
                          <div className="flex gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-green-600"
                              onClick={() => handleApproveExpense(expense.id)}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8 text-red-600"
                              onClick={() => {
                                const reason = prompt('Rejection reason:');
                                if (reason) handleRejectExpense(expense.id, reason);
                              }}
                            >
                              <XCircle className="w-4 h-4" />
                            </Button>
                          </div>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                          onClick={() => handleDeleteExpense(expense.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </motion.div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
          </motion.div>
        </TabsContent>

        {/* Charts Tab */}
        <TabsContent value="charts" className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
              <h3 className="font-semibold mb-4">Budget vs Actual Trend</h3>
              <ResponsiveContainer width="100%" height={400}>
                <AreaChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Area 
                    type="monotone" 
                    dataKey="cumulativeBudget" 
                    fill="#8884d8" 
                    fillOpacity={0.3} 
                    stroke="#8884d8" 
                    name="Budget" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="cumulativeActual" 
                    fill="#82ca9d" 
                    fillOpacity={0.3} 
                    stroke="#82ca9d" 
                    name="Actual" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </motion.div>

            <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
              <h3 className="font-semibold mb-4">Daily Spending</h3>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="budget" fill="#8884d8" name="Daily Budget" />
                  <Bar dataKey="actual" fill="#82ca9d" name="Actual Spending" />
                </BarChart>
              </ResponsiveContainer>
            </motion.div>
          </div>
        </TabsContent>
      </Tabs>

      {/* Settings Dialog */}
      <Dialog open={showSettings} onOpenChange={setShowSettings}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Budget Settings</DialogTitle>
            <DialogDescription>Configure budget alerts, forecasting, and approval workflows</DialogDescription>
          </DialogHeader>
          {budgetSettings && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Budget Alerts</Label>
                  <p className="text-sm text-muted-foreground">Get notified when budget thresholds are reached</p>
                </div>
                <Switch
                  checked={budgetSettings.enable_alerts}
                  onCheckedChange={(checked) => 
                    setBudgetSettings({ ...budgetSettings, enable_alerts: checked })
                  }
                />
              </div>
              
              {budgetSettings.enable_alerts && (
                <div>
                  <Label>Alert Threshold (%)</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={budgetSettings.alert_threshold}
                    onChange={(e) => 
                      setBudgetSettings({ ...budgetSettings, alert_threshold: parseFloat(e.target.value) || 80 })
                    }
                  />
                </div>
              )}

              <div className="flex items-center justify-between">
                <div>
                  <Label>Enable Forecasting</Label>
                  <p className="text-sm text-muted-foreground">Predict future spending based on historical data</p>
                </div>
                <Switch
                  checked={budgetSettings.forecasting_enabled}
                  onCheckedChange={(checked) => 
                    setBudgetSettings({ ...budgetSettings, forecasting_enabled: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <div>
                  <Label>Require Approval</Label>
                  <p className="text-sm text-muted-foreground">Expenses above threshold require approval</p>
                </div>
                <Switch
                  checked={budgetSettings.approval_required}
                  onCheckedChange={(checked) => 
                    setBudgetSettings({ ...budgetSettings, approval_required: checked })
                  }
                />
              </div>

              {budgetSettings.approval_required && (
                <div>
                  <Label>Approval Threshold</Label>
                  <Input
                    type="number"
                    min="0"
                    value={budgetSettings.approval_threshold}
                    onChange={(e) => 
                      setBudgetSettings({ ...budgetSettings, approval_threshold: parseFloat(e.target.value) || 0 })
                    }
                    placeholder="Expenses above this amount require approval"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2 pt-4">
                <Button variant="outline" onClick={() => setShowSettings(false)}>
                  Cancel
                </Button>
                <Button onClick={handleSaveSettings}>
                  Save Settings
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </motion.div>
  );
}
