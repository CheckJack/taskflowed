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
import { Plus, Trash2, Edit2, DollarSign, TrendingUp, TrendingDown, PieChart, Wallet, ArrowUpRight, ArrowDownRight, X, ChevronRight, LayoutDashboard } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';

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
  { value: 'development', label: 'Development', color: 'hsl(168 84% 50%)' },
  { value: 'design', label: 'Design', color: 'hsl(280 84% 60%)' },
  { value: 'marketing', label: 'Marketing', color: 'hsl(38 92% 50%)' },
  { value: 'infrastructure', label: 'Infrastructure', color: 'hsl(200 84% 50%)' },
  { value: 'tools', label: 'Tools & Software', color: 'hsl(320 84% 50%)' },
  { value: 'personnel', label: 'Personnel', color: 'hsl(140 60% 45%)' },
  { value: 'other', label: 'Other', color: 'hsl(220 14% 50%)' },
];

const CURRENCIES = [
  { value: 'USD', label: 'USD ($)', symbol: '$' },
  { value: 'EUR', label: 'EUR (€)', symbol: '€' },
  { value: 'GBP', label: 'GBP (£)', symbol: '£' },
  { value: 'BRL', label: 'BRL (R$)', symbol: 'R$' },
];

export function BudgetDialog({ open, onOpenChange, projectId }: BudgetDialogProps) {
  const { user } = useAuth();
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingBudget, setEditingBudget] = useState<Budget | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');
  
  // Form state
  const [name, setName] = useState('');
  const [category, setCategory] = useState('development');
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
    setCategory('development');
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
        setActiveTab('budgets');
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
    setActiveTab('add');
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
    return CURRENCIES.find(c => c.value === curr)?.symbol || curr;
  };

  const formatCurrency = (value: number, curr: string) => {
    return `${getCurrencySymbol(curr)}${value.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
  };

  const getCategoryColor = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.color || 'hsl(220 14% 50%)';
  };

  const getCategoryLabel = (cat: string) => {
    return CATEGORIES.find(c => c.value === cat)?.label || cat;
  };

  const totalBudget = budgets.reduce((sum, b) => sum + Number(b.amount), 0);
  const totalSpent = budgets.reduce((sum, b) => sum + Number(b.spent), 0);
  const totalRemaining = totalBudget - totalSpent;
  const overallPercentage = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  // Group budgets by category
  const budgetsByCategory = CATEGORIES.map(cat => {
    const categoryBudgets = budgets.filter(b => b.category === cat.value);
    const categoryTotal = categoryBudgets.reduce((sum, b) => sum + Number(b.amount), 0);
    const categorySpent = categoryBudgets.reduce((sum, b) => sum + Number(b.spent), 0);
    return {
      ...cat,
      budgets: categoryBudgets,
      total: categoryTotal,
      spent: categorySpent,
      percentage: categoryTotal > 0 ? (categorySpent / categoryTotal) * 100 : 0,
    };
  }).filter(cat => cat.budgets.length > 0);

  const filteredBudgets = selectedCategory 
    ? budgets.filter(b => b.category === selectedCategory)
    : budgets;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] p-0 overflow-hidden">
        <div className="flex flex-col h-full max-h-[90vh]">
          {/* Header */}
          <div className="p-4 sm:p-6 border-b border-border bg-gradient-to-r from-primary/10 via-transparent to-transparent">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-lg sm:text-xl">
                <div className="p-2 rounded-lg bg-primary/20">
                  <Wallet className="w-5 h-5 sm:w-6 sm:h-6 text-primary" />
                </div>
                Budget Dashboard
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm">
                Track and manage your project budget allocations
              </DialogDescription>
            </DialogHeader>
          </div>

          {/* Tabs Navigation */}
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col overflow-hidden">
            <div className="px-4 sm:px-6 pt-4 border-b border-border">
              <TabsList className="w-full grid grid-cols-3 h-10 sm:h-11">
                <TabsTrigger value="overview" className="text-xs sm:text-sm gap-1.5">
                  <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden xs:inline">Overview</span>
                </TabsTrigger>
                <TabsTrigger value="budgets" className="text-xs sm:text-sm gap-1.5">
                  <PieChart className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden xs:inline">Budgets</span>
                </TabsTrigger>
                <TabsTrigger value="add" className="text-xs sm:text-sm gap-1.5">
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden xs:inline">{editingBudget ? 'Edit' : 'Add New'}</span>
                </TabsTrigger>
              </TabsList>
            </div>

            <ScrollArea className="flex-1">
              {/* Overview Tab */}
              <TabsContent value="overview" className="p-4 sm:p-6 m-0 space-y-4 sm:space-y-6">
                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : budgets.length === 0 ? (
                  <div className="text-center py-12">
                    <div className="p-4 rounded-full bg-muted/50 w-fit mx-auto mb-4">
                      <Wallet className="w-8 h-8 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-semibold text-foreground mb-2">No Budget Items</h3>
                    <p className="text-muted-foreground text-sm mb-4">
                      Start tracking your project expenses by adding budget items
                    </p>
                    <Button onClick={() => setActiveTab('add')} size="sm">
                      <Plus className="w-4 h-4 mr-2" />
                      Add First Budget
                    </Button>
                  </div>
                ) : (
                  <>
                    {/* Main Stats */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                      <div className="col-span-2 lg:col-span-1 bg-gradient-to-br from-primary/20 to-primary/5 rounded-xl p-4 sm:p-5 border border-primary/20">
                        <div className="flex items-center gap-2 mb-2">
                          <Wallet className="w-4 h-4 text-primary" />
                          <span className="text-xs sm:text-sm text-muted-foreground">Total Budget</span>
                        </div>
                        <p className="text-xl sm:text-2xl lg:text-3xl font-bold text-foreground">
                          {formatCurrency(totalBudget, 'USD')}
                        </p>
                      </div>
                      
                      <div className="bg-card rounded-xl p-4 sm:p-5 border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <ArrowUpRight className="w-4 h-4 text-destructive" />
                          <span className="text-xs sm:text-sm text-muted-foreground">Spent</span>
                        </div>
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold text-foreground">
                          {formatCurrency(totalSpent, 'USD')}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {overallPercentage.toFixed(1)}% of budget
                        </p>
                      </div>
                      
                      <div className="bg-card rounded-xl p-4 sm:p-5 border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <ArrowDownRight className={`w-4 h-4 ${totalRemaining >= 0 ? 'text-success' : 'text-destructive'}`} />
                          <span className="text-xs sm:text-sm text-muted-foreground">Remaining</span>
                        </div>
                        <p className={`text-lg sm:text-xl lg:text-2xl font-bold ${totalRemaining >= 0 ? 'text-success' : 'text-destructive'}`}>
                          {formatCurrency(Math.abs(totalRemaining), 'USD')}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {totalRemaining >= 0 ? 'Available' : 'Over budget'}
                        </p>
                      </div>

                      <div className="bg-card rounded-xl p-4 sm:p-5 border border-border">
                        <div className="flex items-center gap-2 mb-2">
                          <PieChart className="w-4 h-4 text-primary" />
                          <span className="text-xs sm:text-sm text-muted-foreground">Categories</span>
                        </div>
                        <p className="text-lg sm:text-xl lg:text-2xl font-bold text-foreground">
                          {budgetsByCategory.length}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Active categories
                        </p>
                      </div>
                    </div>

                    {/* Overall Progress */}
                    <div className="bg-card rounded-xl p-4 sm:p-5 border border-border">
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="font-semibold text-sm sm:text-base">Budget Utilization</h3>
                        <span className={`text-sm font-medium ${overallPercentage > 100 ? 'text-destructive' : overallPercentage > 80 ? 'text-warning' : 'text-success'}`}>
                          {overallPercentage.toFixed(1)}%
                        </span>
                      </div>
                      <div className="relative h-4 bg-muted rounded-full overflow-hidden">
                        <div 
                          className={`absolute inset-y-0 left-0 rounded-full transition-all duration-500 ${
                            overallPercentage > 100 ? 'bg-destructive' : overallPercentage > 80 ? 'bg-warning' : 'bg-primary'
                          }`}
                          style={{ width: `${Math.min(overallPercentage, 100)}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-xs text-muted-foreground mt-2">
                        <span>{formatCurrency(totalSpent, 'USD')} spent</span>
                        <span>{formatCurrency(totalBudget, 'USD')} total</span>
                      </div>
                    </div>

                    {/* Category Breakdown */}
                    <div className="bg-card rounded-xl p-4 sm:p-5 border border-border">
                      <h3 className="font-semibold text-sm sm:text-base mb-4">Category Breakdown</h3>
                      <div className="space-y-4">
                        {budgetsByCategory.map((cat) => (
                          <div 
                            key={cat.value} 
                            className="group cursor-pointer"
                            onClick={() => {
                              setSelectedCategory(cat.value);
                              setActiveTab('budgets');
                            }}
                          >
                            <div className="flex items-center justify-between mb-2">
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-3 h-3 rounded-full" 
                                  style={{ backgroundColor: cat.color }}
                                />
                                <span className="text-sm font-medium">{cat.label}</span>
                                <span className="text-xs text-muted-foreground">
                                  ({cat.budgets.length} item{cat.budgets.length !== 1 ? 's' : ''})
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">
                                  {formatCurrency(cat.spent, 'USD')} / {formatCurrency(cat.total, 'USD')}
                                </span>
                                <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
                              </div>
                            </div>
                            <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                              <div 
                                className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                                style={{ 
                                  width: `${Math.min(cat.percentage, 100)}%`,
                                  backgroundColor: cat.percentage > 100 ? 'hsl(0 72% 51%)' : cat.color
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>

              {/* Budgets List Tab */}
              <TabsContent value="budgets" className="p-4 sm:p-6 m-0 space-y-4">
                {/* Category Filter */}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant={selectedCategory === null ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedCategory(null)}
                    className="text-xs"
                  >
                    All
                  </Button>
                  {budgetsByCategory.map((cat) => (
                    <Button
                      key={cat.value}
                      variant={selectedCategory === cat.value ? "default" : "outline"}
                      size="sm"
                      onClick={() => setSelectedCategory(cat.value)}
                      className="text-xs gap-1.5"
                    >
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.label}
                    </Button>
                  ))}
                </div>

                {/* Add Budget Button */}
                <Button 
                  onClick={() => {
                    resetForm();
                    setActiveTab('add');
                  }} 
                  className="w-full"
                  variant="outline"
                >
                  <Plus className="w-4 h-4 mr-2" />
                  Add Budget Item
                </Button>

                {loading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
                  </div>
                ) : filteredBudgets.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground text-sm">
                    {selectedCategory ? 'No budget items in this category' : 'No budget items yet'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                    {filteredBudgets.map((budget) => {
                      const percentage = budget.amount > 0 ? (Number(budget.spent) / Number(budget.amount)) * 100 : 0;
                      const isOverBudget = percentage > 100;
                      const catColor = getCategoryColor(budget.category);
                      
                      return (
                        <div 
                          key={budget.id} 
                          className="bg-card border border-border rounded-xl p-4 hover:border-primary/30 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2 mb-3">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <div 
                                  className="w-2.5 h-2.5 rounded-full shrink-0" 
                                  style={{ backgroundColor: catColor }}
                                />
                                <h4 className="font-medium text-foreground text-sm truncate">{budget.name}</h4>
                              </div>
                              <p className="text-xs text-muted-foreground">{getCategoryLabel(budget.category)}</p>
                            </div>
                            <div className="flex gap-1 shrink-0">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7"
                                onClick={() => handleEdit(budget)}
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                onClick={() => handleDelete(budget.id)}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>
                          
                          {/* Amount Display */}
                          <div className="flex items-end justify-between mb-3">
                            <div>
                              <p className="text-xs text-muted-foreground mb-0.5">Spent</p>
                              <p className="text-lg font-bold text-foreground">
                                {formatCurrency(Number(budget.spent), budget.currency)}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-muted-foreground mb-0.5">Budget</p>
                              <p className="text-sm text-muted-foreground">
                                {formatCurrency(Number(budget.amount), budget.currency)}
                              </p>
                            </div>
                          </div>
                          
                          {/* Progress Bar */}
                          <div className="space-y-1.5">
                            <div className="relative h-2 bg-muted rounded-full overflow-hidden">
                              <div 
                                className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                                style={{ 
                                  width: `${Math.min(percentage, 100)}%`,
                                  backgroundColor: isOverBudget ? 'hsl(0 72% 51%)' : catColor
                                }}
                              />
                            </div>
                            <div className="flex items-center justify-between">
                              <span className={`text-xs font-medium flex items-center gap-1 ${isOverBudget ? 'text-destructive' : 'text-muted-foreground'}`}>
                                {isOverBudget ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                {percentage.toFixed(1)}% used
                              </span>
                              <span className={`text-xs ${isOverBudget ? 'text-destructive' : 'text-success'}`}>
                                {isOverBudget 
                                  ? `-${formatCurrency(Number(budget.spent) - Number(budget.amount), budget.currency)}`
                                  : `${formatCurrency(Number(budget.amount) - Number(budget.spent), budget.currency)} left`
                                }
                              </span>
                            </div>
                          </div>
                          
                          {budget.notes && (
                            <p className="text-xs text-muted-foreground mt-3 pt-3 border-t border-border line-clamp-2">
                              {budget.notes}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </TabsContent>

              {/* Add/Edit Tab */}
              <TabsContent value="add" className="p-4 sm:p-6 m-0">
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="flex items-center justify-between">
                    <h3 className="font-semibold text-base sm:text-lg">
                      {editingBudget ? 'Edit Budget Item' : 'Create New Budget'}
                    </h3>
                    {editingBudget && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetForm}
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel Edit
                      </Button>
                    )}
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="name" className="text-sm">Budget Name *</Label>
                      <Input
                        id="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g., Frontend Development"
                        required
                        className="h-10 sm:h-11"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="category" className="text-sm">Category *</Label>
                      <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger className="h-10 sm:h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CATEGORIES.map(cat => (
                            <SelectItem key={cat.value} value={cat.value}>
                              <div className="flex items-center gap-2">
                                <div 
                                  className="w-2.5 h-2.5 rounded-full" 
                                  style={{ backgroundColor: cat.color }}
                                />
                                {cat.label}
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="currency" className="text-sm">Currency</Label>
                      <Select value={currency} onValueChange={setCurrency}>
                        <SelectTrigger className="h-10 sm:h-11">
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
                      <Label htmlFor="amount" className="text-sm">Budget Amount *</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                          {getCurrencySymbol(currency)}
                        </span>
                        <Input
                          id="amount"
                          type="number"
                          step="0.01"
                          min="0"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                          placeholder="0.00"
                          required
                          className="h-10 sm:h-11 pl-8"
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="spent" className="text-sm">Amount Spent</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                          {getCurrencySymbol(currency)}
                        </span>
                        <Input
                          id="spent"
                          type="number"
                          step="0.01"
                          min="0"
                          value={spent}
                          onChange={(e) => setSpent(e.target.value)}
                          placeholder="0.00"
                          className="h-10 sm:h-11 pl-8"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="notes" className="text-sm">Notes (Optional)</Label>
                    <Textarea
                      id="notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Additional details about this budget item..."
                      rows={3}
                      className="resize-none"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <Button type="submit" className="flex-1 h-10 sm:h-11">
                      <Plus className="w-4 h-4 mr-2" />
                      {editingBudget ? 'Update Budget Item' : 'Create Budget Item'}
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => {
                        resetForm();
                        setActiveTab('budgets');
                      }}
                      className="h-10 sm:h-11"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </TabsContent>
            </ScrollArea>
          </Tabs>
        </div>
      </DialogContent>
    </Dialog>
  );
}
