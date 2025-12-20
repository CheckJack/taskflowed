import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Plus, Trash2, Edit2, DollarSign, TrendingUp, TrendingDown } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

interface Budget {
  id: string;
  project_id: string;
  name: string;
  category: string;
  amount: number;
  spent: number;
  currency: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

interface BudgetDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}

const CATEGORIES = [
  { value: 'development', label: 'Development' },
  { value: 'design', label: 'Design' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'infrastructure', label: 'Infrastructure' },
  { value: 'tools', label: 'Tools & Software' },
  { value: 'personnel', label: 'Personnel' },
  { value: 'other', label: 'Other' },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD ($)' },
  { value: 'EUR', label: 'EUR (€)' },
  { value: 'GBP', label: 'GBP (£)' },
  { value: 'BRL', label: 'BRL (R$)' },
];

export function BudgetDialog({ open, onOpenChange, projectId }: BudgetDialogProps) {
  const { user } = useAuth();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  
  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('general');
  const [amount, setAmount] = useState('');
  const [spent, setSpent] = useState('');
  const [currency, setCurrency] = useState('USD');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open && projectId) {
      fetchBudgets();
    }
  }, [open, projectId]);

  const fetchBudgets = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('project_budgets')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error fetching budgets:', error);
      toast.error('Failed to load budgets');
    } else {
      setBudgets(data || []);
    }
    setLoading(false);
  };

  const resetForm = () => {
    setName('');
    setCategory('general');
    setAmount('');
    setSpent('');
    setCurrency('USD');
    setNotes('');
    setEditingBudget(null);
    setShowAddForm(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    const budgetData = {
      project_id: projectId,
      name,
      category,
      amount: parseFloat(amount) || 0,
      spent: parseFloat(spent) || 0,
      currency,
      notes: notes || null,
      created_by: user.id,
    };

    if (editingBudget) {
      const { error } = await supabase
        .from('project_budgets')
        .update(budgetData)
        .eq('id', editingBudget.id);

      if (error) {
        console.error('Error updating budget:', error);
        toast.error('Failed to update budget');
      } else {
        toast.success('Budget updated');
        fetchBudgets();
        resetForm();
      }
    } else {
      const { error } = await supabase
        .from('project_budgets')
        .insert(budgetData);

      if (error) {
        console.error('Error creating budget:', error);
        toast.error('Failed to create budget');
      } else {
        toast.success('Budget created');
        fetchBudgets();
        resetForm();
      }
    }
  };

  const handleEdit = (budget: Budget) => {
    setEditingBudget(budget);
    setName(budget.name);
    setCategory(budget.category);
    setAmount(budget.amount.toString());
    setSpent(budget.spent.toString());
    setCurrency(budget.currency);
    setNotes(budget.notes || '');
    setShowAddForm(true);
  };

  const handleDelete = async (budgetId: string) => {
    const { error } = await supabase
      .from('project_budgets')
      .delete()
      .eq('id', budgetId);

    if (error) {
      console.error('Error deleting budget:', error);
      toast.error('Failed to delete budget');
    } else {
      toast.success('Budget deleted');
      fetchBudgets();
    }
  };

  const getCurrencySymbol = (curr: string) => {
    switch (curr) {
      case 'USD': return '$';
      case 'EUR': return '€';
      case 'GBP': return '£';
      case 'BRL': return 'R$';
      default: return curr;
    }
  };

  const formatCurrency = (value: number, curr: string) => {
    return `${getCurrencySymbol(curr)}${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  };

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = budgets.reduce((sum, b) => sum + Number(b.spent), 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPercentage = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Budget & Cost Tracking
          </DialogTitle>
          <DialogDescription>
            Track and manage project budgets and expenses
          </DialogDescription>
        </DialogHeader>

        {/* Summary Cards */}
        {budgets.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
            <div className="bg-secondary/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Total Budget</p>
              <p className="text-base sm:text-lg font-bold text-foreground">{formatCurrency(totalBudget, 'USD')}</p>
            </div>
            <div className="bg-secondary/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Total Spent</p>
              <p className="text-base sm:text-lg font-bold text-destructive">{formatCurrency(totalSpent, 'USD')}</p>
            </div>
            <div className="bg-secondary/50 rounded-lg p-3">
              <p className="text-xs text-muted-foreground">Remaining</p>
              <p className={`text-base sm:text-lg font-bold ${totalRemaining >= 0 ? 'text-green-500' : 'text-destructive'}`}>
                {formatCurrency(totalRemaining, 'USD')}
              </p>
            </div>
          </div>
        )}

        {budgets.length > 0 && (
          <div className="mb-4">
            <div className="flex justify-between text-sm mb-1">
              <span className="text-muted-foreground">Overall Progress</span>
              <span className={overallPercentage > 100 ? 'text-destructive' : 'text-foreground'}>
                {overallPercentage.toFixed(1)}%
              </span>
            </div>
            <Progress value={Math.min(overallPercentage, 100)} className="h-2" />
          </div>
        )}

        {!showAddForm && (
          <Button onClick={() => setShowAddForm(true)} className="w-full mb-4">
            <Plus className="w-4 h-4 mr-2" />
            Add Budget Item
          </Button>
        )}

        {showAddForm && (
          <form onSubmit={handleSubmit} className="space-y-4 p-3 sm:p-4 bg-secondary/30 rounded-lg mb-4">
            <h3 className="font-semibold text-sm sm:text-base">{editingBudget ? 'Edit Budget Item' : 'New Budget Item'}</h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm">Name</Label>
                <Input
                  id="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Frontend Development"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="category" className="text-sm">Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map(cat => (
                      <SelectItem key={cat.value} value={cat.value}>{cat.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
              <div className="space-y-2">
                <Label htmlFor="currency" className="text-sm">Currency</Label>
                <Select value={currency} onValueChange={setCurrency}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCIES.map(curr => (
                      <SelectItem key={curr.value} value={curr.value}>{curr.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="amount" className="text-sm">Budget Amount</Label>
                <Input
                  id="amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  required
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="spent" className="text-sm">Amount Spent</Label>
                <Input
                  id="spent"
                  type="number"
                  step="0.01"
                  min="0"
                  value={spent}
                  onChange={(e) => setSpent(e.target.value)}
                  placeholder="0.00"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="notes" className="text-sm">Notes</Label>
              <Textarea
                id="notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Additional notes..."
                rows={2}
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <Button type="submit" className="flex-1 text-sm">
                {editingBudget ? 'Update' : 'Add'} Budget Item
              </Button>
              <Button type="button" variant="outline" onClick={resetForm} className="text-sm">
                Cancel
              </Button>
            </div>
          </form>
        )}

        {loading ? (
          <div className="text-center py-8 text-muted-foreground">Loading budgets...</div>
        ) : budgets.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            No budget items yet. Add your first budget item to start tracking costs.
          </div>
        ) : (
          <div className="space-y-3">
            {budgets.map((budget) => {
              const percentage = budget.amount > 0 ? (Number(budget.spent) / Number(budget.amount)) * 100 : 0;
              const isOverBudget = percentage > 100;
              
              return (
                <div key={budget.id} className="bg-card border border-border rounded-lg p-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0 flex-1">
                      <h4 className="font-medium text-foreground text-sm sm:text-base truncate">{budget.name}</h4>
                      <p className="text-xs text-muted-foreground capitalize">{budget.category}</p>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 sm:h-8 sm:w-8"
                        onClick={() => handleEdit(budget)}
                      >
                        <Edit2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 sm:h-8 sm:w-8 text-destructive hover:text-destructive"
                        onClick={() => handleDelete(budget.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </Button>
                    </div>
                  </div>
                  
                  <div className="flex flex-col sm:flex-row sm:justify-between gap-1 sm:gap-0 text-xs sm:text-sm mb-2">
                    <span className="text-muted-foreground truncate">
                      {formatCurrency(Number(budget.spent), budget.currency)} / {formatCurrency(Number(budget.amount), budget.currency)}
                    </span>
                    <span className={`flex items-center gap-1 ${isOverBudget ? 'text-destructive' : 'text-green-500'}`}>
                      {isOverBudget ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                      {percentage.toFixed(1)}%
                    </span>
                  </div>
                  
                  <Progress 
                    value={Math.min(percentage, 100)}
                    className={`h-2 ${isOverBudget ? '[&>div]:bg-destructive' : ''}`}
                  />
                  
                  {budget.notes && (
                    <p className="text-xs text-muted-foreground mt-2">{budget.notes}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
