import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useApp } from '@/context/AppContext';
import { toast } from 'sonner';
import { 
  ArrowLeft, Wallet, Plus, Trash2, DollarSign, 
  TrendingDown, Receipt, Calendar, Edit2, Check, X 
} from 'lucide-react';

interface Expense {
  id: string;
  project_id: string;
  user_id: string;
  description: string;
  amount: number;
  category: string;
  created_at: string;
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
  
  // Add expense form state
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [expenseDescription, setExpenseDescription] = useState('');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseCategory, setExpenseCategory] = useState('other');

  const project = projects.find(p => p.id === projectId);

  useEffect(() => {
    if (projectId) {
      fetchExpenses();
      fetchBudget();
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
    }
    setLoading(false);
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
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const { error } = await supabase
      .from('expenses')
      .insert({
        project_id: projectId,
        user_id: user.id,
        description: expenseDescription,
        amount: parseFloat(expenseAmount) || 0,
        category: expenseCategory,
      });

    if (error) {
      console.error('Error adding expense:', error);
      toast.error('Failed to add expense');
    } else {
      toast.success('Expense added');
      setExpenseDescription('');
      setExpenseAmount('');
      setExpenseCategory('other');
      setShowAddExpense(false);
      fetchExpenses();
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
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

  const getCurrencySymbol = (curr: string) => {
    return CURRENCIES.find(c => c.value === curr)?.symbol || curr;
  };

  const formatCurrency = (value: number, curr: string) => {
    return `${getCurrencySymbol(curr)}${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  };

  const getCategoryLabel = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.label || cat;
  };

  const getCategoryColor = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.color || 'hsl(220, 14%, 50%)';
  };

  const totalBudget = parseFloat(budgetAmount) || 0;
  const totalSpent = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const remaining = totalBudget - totalSpent;
  const percentageUsed = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  // Group expenses by category
  const expensesByCategory = CATEGORIES.map(cat => ({
    ...cat,
    total: expenses.filter(e => e.category === cat.value).reduce((sum, e) => sum + Number(e.amount), 0),
    count: expenses.filter(e => e.category === cat.value).length,
  })).filter(cat => cat.count > 0);

  const containerVariants = {
    hidden: { opacity: 0 },
    show: { opacity: 1, transition: { staggerChildren: 0.1 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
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
      </motion.div>

      {/* Main Budget Card */}
      <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold">Total Budget</h2>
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
            <div className="text-4xl font-bold text-foreground">
              {formatCurrency(totalBudget, budgetCurrency)}
            </div>
            
            {/* Progress Bar */}
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Spent: {formatCurrency(totalSpent, budgetCurrency)}</span>
                <span className={`font-medium ${remaining >= 0 ? 'text-success' : 'text-destructive'}`}>
                  {remaining >= 0 ? 'Remaining' : 'Over budget'}: {formatCurrency(Math.abs(remaining), budgetCurrency)}
                </span>
              </div>
              <div className="relative h-3 bg-muted rounded-full overflow-hidden">
                <div 
                  className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${
                    percentageUsed > 100 ? 'bg-destructive' : percentageUsed > 80 ? 'bg-warning' : 'bg-primary'
                  }`}
                  style={{ width: `${Math.min(percentageUsed, 100)}%` }}
                />
              </div>
              <div className="text-center text-sm text-muted-foreground">
                {percentageUsed.toFixed(1)}% used
              </div>
            </div>
          </div>
        )}
      </motion.div>

      {/* Stats Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <TrendingDown className="w-4 h-4 text-destructive" />
            <span className="text-sm text-muted-foreground">Total Spent</span>
          </div>
          <p className="text-xl font-bold text-foreground">{formatCurrency(totalSpent, budgetCurrency)}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Wallet className={`w-4 h-4 ${remaining >= 0 ? 'text-success' : 'text-destructive'}`} />
            <span className="text-sm text-muted-foreground">Remaining</span>
          </div>
          <p className={`text-xl font-bold ${remaining >= 0 ? 'text-success' : 'text-destructive'}`}>
            {formatCurrency(Math.abs(remaining), budgetCurrency)}
          </p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Receipt className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">Expenses</span>
          </div>
          <p className="text-xl font-bold text-foreground">{expenses.length}</p>
        </div>
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <DollarSign className="w-4 h-4 text-primary" />
            <span className="text-sm text-muted-foreground">Avg Expense</span>
          </div>
          <p className="text-xl font-bold text-foreground">
            {formatCurrency(expenses.length > 0 ? totalSpent / expenses.length : 0, budgetCurrency)}
          </p>
        </div>
      </motion.div>

      {/* Category Breakdown */}
      {expensesByCategory.length > 0 && (
        <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
          <h2 className="text-lg font-semibold mb-4">Spending by Category</h2>
          <div className="space-y-3">
            {expensesByCategory.map(cat => (
              <div key={cat.value} className="flex items-center gap-3">
                <div 
                  className="w-3 h-3 rounded-full shrink-0" 
                  style={{ backgroundColor: cat.color }}
                />
                <span className="text-sm flex-1">{cat.label}</span>
                <span className="text-sm text-muted-foreground">{cat.count} expense{cat.count !== 1 ? 's' : ''}</span>
                <span className="text-sm font-medium">{formatCurrency(cat.total, budgetCurrency)}</span>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Add Expense Section */}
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
              className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6 pb-6 border-b border-border"
            >
              <div className="sm:col-span-2">
                <Label>Description</Label>
                <Input
                  value={expenseDescription}
                  onChange={(e) => setExpenseDescription(e.target.value)}
                  placeholder="What was this expense for?"
                  required
                />
              </div>
              <div>
                <Label>Amount</Label>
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
              <div className="sm:col-span-4 flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAddExpense(false)}>
                  Cancel
                </Button>
                <Button type="submit">Add Expense</Button>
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
          <ScrollArea className="h-[400px]">
            <div className="space-y-2">
              {expenses.map((expense) => (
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
                    <p className="font-medium text-foreground truncate">{expense.description}</p>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span>{getCategoryLabel(expense.category)}</span>
                      <span>•</span>
                      <span>{new Date(expense.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-destructive">
                      -{formatCurrency(expense.amount, budgetCurrency)}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="opacity-0 group-hover:opacity-100 transition-opacity text-destructive hover:text-destructive"
                    onClick={() => handleDeleteExpense(expense.id)}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </motion.div>
              ))}
            </div>
          </ScrollArea>
        )}
      </motion.div>
    </motion.div>
  );
}