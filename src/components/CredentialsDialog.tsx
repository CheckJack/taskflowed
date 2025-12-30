import { useState, useEffect, useMemo } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { 
  Key, Plus, Trash2, Eye, EyeOff, Copy, Clock, Users, ShieldCheck, Search, 
  Download, Upload, RefreshCw, Lock, Unlock, Calendar, Tag, Share2, 
  History, Settings, X, Check, AlertCircle
} from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { 
  encryptPassword, 
  decryptPassword, 
  generatePassword, 
  exportCredentials, 
  importCredentials,
  calculatePasswordStrength,
  type PasswordGeneratorOptions
} from '@/lib/credentialUtils';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Credential {
  id: string;
  name: string;
  username: string | null;
  password: string | null;
  encrypted_password: string | null;
  url: string | null;
  notes: string | null;
  category: string | null;
  expires_at: string | null;
  is_encrypted: boolean | null;
  encryption_key_id: string | null;
  created_at: string;
}

interface AccessCode {
  id: string;
  code: string;
  expires_at: string;
  used_by: string | null;
  used_at: string | null;
  created_at: string;
}

interface CredentialShare {
  id: string;
  credential_id: string;
  shared_with_user_id: string;
  shared_by_user_id: string;
  permission: 'view' | 'edit';
  expires_at: string | null;
  created_at: string;
  shared_with_user?: {
    name: string;
    email: string;
  };
}

interface AccessLog {
  id: string;
  credential_id: string;
  user_id: string;
  action: string;
  ip_address: string | null;
  user_agent: string | null;
  accessed_at: string;
  user?: {
    name: string;
    email: string;
  };
}

interface CredentialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
}

const DEFAULT_CATEGORIES = [
  { name: 'general', color: '#3b82f6' },
  { name: 'database', color: '#10b981' },
  { name: 'api', color: '#f59e0b' },
  { name: 'ssh', color: '#8b5cf6' },
  { name: 'email', color: '#ec4899' },
  { name: 'cloud', color: '#06b6d4' },
  { name: 'social', color: '#14b8a6' },
];

interface ShareCredentialDialogProps {
  credentialId: string;
  onShare: (userId: string, permission: 'view' | 'edit', expiresAt?: Date) => Promise<void>;
  onClose: () => void;
}

function ShareCredentialDialog({ credentialId, onShare, onClose }: ShareCredentialDialogProps) {
  const [users, setUsers] = useState<Array<{ id: string; name: string; email: string }>>([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [permission, setPermission] = useState<'view' | 'edit'>('view');
  const [expiresAt, setExpiresAt] = useState<Date | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('id, name, email')
          .neq('id', user?.id || '');
        
        if (data) {
          setUsers(data);
        }
      } catch (error) {
        console.error('Error fetching users:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchUsers();
  }, [user]);

  const handleShare = async () => {
    if (!selectedUserId) {
      toast.error('Please select a user');
      return;
    }
    await onShare(selectedUserId, permission, expiresAt);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <Label>Share with</Label>
        <Select value={selectedUserId} onValueChange={setSelectedUserId}>
          <SelectTrigger>
            <SelectValue placeholder="Select a user..." />
          </SelectTrigger>
          <SelectContent>
            {users.map(u => (
              <SelectItem key={u.id} value={u.id}>
                {u.name} ({u.email})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Permission</Label>
        <Select value={permission} onValueChange={(v) => setPermission(v as 'view' | 'edit')}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="view">View Only</SelectItem>
            <SelectItem value="edit">Can Edit</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label>Expires At (Optional)</Label>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-full justify-start text-left font-normal",
                !expiresAt && "text-muted-foreground"
              )}
            >
              <Calendar className="mr-2 h-4 w-4" />
              {expiresAt ? format(expiresAt, 'PPP') : 'No expiry'}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0">
            <CalendarComponent
              mode="single"
              selected={expiresAt}
              onSelect={(date) => setExpiresAt(date)}
            />
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex justify-end gap-2 pt-4">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={handleShare} disabled={!selectedUserId || loading}>
          Share
        </Button>
      </div>
    </div>
  );
}

export function CredentialsDialog({ open, onOpenChange, projectId }: CredentialsDialogProps) {
  const { user, profile } = useAuth();
  const [isAdmin, setIsAdmin] = useState(false);
  const [hasAccess, setHasAccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [accessCode, setAccessCode] = useState('');
  const [credentials, setCredentials] = useState<Credential[]>([]);
  const [accessCodes, setAccessCodes] = useState<AccessCode[]>([]);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<'credentials' | 'codes' | 'shares' | 'logs'>('credentials');
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [categories, setCategories] = useState<string[]>(['general']);
  const [shares, setShares] = useState<CredentialShare[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [selectedCredential, setSelectedCredential] = useState<string | null>(null);
  const [showShareDialog, setShowShareDialog] = useState(false);
  const [showPasswordGenerator, setShowPasswordGenerator] = useState(false);
  const [passwordGenOptions, setPasswordGenOptions] = useState<PasswordGeneratorOptions>({
    length: 16,
    includeUppercase: true,
    includeLowercase: true,
    includeNumbers: true,
    includeSymbols: true,
    excludeSimilar: false,
  });
  const [decryptedPasswords, setDecryptedPasswords] = useState<Record<string, string>>({});

  const [newCredential, setNewCredential] = useState({
    name: '',
    username: '',
    password: '',
    url: '',
    notes: '',
    category: 'general',
    expiresAt: null as Date | null,
    encryptPassword: false,
  });

  useEffect(() => {
    if (open && user) {
      checkAccess();
    }
  }, [open, user, projectId]);

  const checkAccess = async () => {
    if (!user) return;
    setLoading(true);
    
    try {
      // Check if user is admin
      const { data: adminData } = await supabase
        .from('credential_admins')
        .select('email')
        .single();
      
      const userIsAdmin = adminData?.email === profile?.email;
      setIsAdmin(userIsAdmin);
      
      if (userIsAdmin) {
        setHasAccess(true);
        await fetchCredentials();
        await fetchAccessCodes();
        await fetchCategories();
      } else {
        // Check if user has valid access grant
        const { data: grants } = await supabase
          .from('credential_access_grants')
          .select('*')
          .eq('project_id', projectId)
          .eq('user_id', user.id)
          .gt('expires_at', new Date().toISOString())
          .limit(1);
        
        if (grants && grants.length > 0) {
          setHasAccess(true);
          await fetchCredentials();
        } else {
          setHasAccess(false);
        }
      }
    } catch (error) {
      console.error('Error checking access:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    const { data } = await supabase
      .from('credential_categories')
      .select('name')
      .eq('project_id', projectId);
    
    if (data) {
      const categoryNames = [...new Set([...DEFAULT_CATEGORIES.map(c => c.name), ...data.map(c => c.name)])];
      setCategories(categoryNames);
    }
  };

  const fetchCredentials = async () => {
    const { data, error } = await supabase
      .from('project_credentials')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    
    if (data && !error) {
      setCredentials(data);
    }
  };

  const fetchShares = async () => {
    if (!selectedCredential) return;
    
    const { data } = await supabase
      .from('credential_shares')
      .select(`
        *,
        shared_with_user:profiles!credential_shares_shared_with_user_id_fkey(id, name, email)
      `)
      .eq('credential_id', selectedCredential);
    
    if (data) {
      setShares(data as any);
    }
  };

  const fetchAccessLogs = async () => {
    if (!selectedCredential) return;
    
    const { data } = await supabase
      .from('credential_access_logs')
      .select(`
        *,
        user:profiles!credential_access_logs_user_id_fkey(id, name, email)
      `)
      .eq('credential_id', selectedCredential)
      .order('accessed_at', { ascending: false })
      .limit(50);
    
    if (data) {
      setAccessLogs(data as any);
    }
  };

  const fetchAccessCodes = async () => {
    const { data, error } = await supabase
      .from('credential_access_codes')
      .select('*')
      .eq('project_id', projectId)
      .order('created_at', { ascending: false });
    
    if (data && !error) {
      setAccessCodes(data);
    }
  };

  const logAccess = async (credentialId: string, action: string) => {
    if (!user) return;
    
    try {
      await supabase.rpc('log_credential_access', {
        _credential_id: credentialId,
        _user_id: user.id,
        _action: action,
      });
    } catch (error) {
      console.error('Error logging access:', error);
    }
  };

  const handleVerifyCode = async () => {
    if (!accessCode.trim() || !user) return;
    
    try {
      const { data: codeData, error: codeError } = await supabase
        .from('credential_access_codes')
        .select('*')
        .eq('code', accessCode.trim())
        .eq('project_id', projectId)
        .gt('expires_at', new Date().toISOString())
        .is('used_by', null)
        .single();
      
      if (codeError || !codeData) {
        toast.error('Invalid or expired code');
        return;
      }
      
      await supabase
        .from('credential_access_codes')
        .update({ 
          used_by: user.id, 
          used_at: new Date().toISOString() 
        })
        .eq('id', codeData.id);
      
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);
      
      await supabase
        .from('credential_access_grants')
        .insert({
          project_id: projectId,
          user_id: user.id,
          expires_at: expiresAt.toISOString(),
          code_id: codeData.id
        });
      
      toast.success('Access granted for 24 hours');
      setHasAccess(true);
      await fetchCredentials();
    } catch (error) {
      console.error('Error verifying code:', error);
      toast.error('Failed to verify code');
    }
  };

  const handleGenerateCode = async () => {
    if (!user) return;
    
    try {
      const code = Math.random().toString(36).substring(2, 10).toUpperCase();
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);
      
      const { error } = await supabase
        .from('credential_access_codes')
        .insert({
          project_id: projectId,
          code,
          created_by: user.id,
          expires_at: expiresAt.toISOString()
        });
      
      if (error) throw error;
      
      toast.success(`Code generated: ${code}`);
      await fetchAccessCodes();
    } catch (error) {
      console.error('Error generating code:', error);
      toast.error('Failed to generate code');
    }
  };

  const handleAddCredential = async () => {
    if (!newCredential.name.trim() || !user) return;
    
    try {
      let passwordToStore = newCredential.password || null;
      let isEncrypted = false;
      let encryptedPassword = null;
      let encryptionKeyId = null;

      if (newCredential.password && newCredential.encryptPassword) {
        const { encrypted, iv } = await encryptPassword(newCredential.password);
        encryptedPassword = JSON.stringify({ encrypted, iv });
        isEncrypted = true;
        encryptionKeyId = user.id; // In production, use a proper key ID
        passwordToStore = null; // Don't store plain text
      }

      const { error } = await supabase
        .from('project_credentials')
        .insert({
          project_id: projectId,
          name: newCredential.name,
          username: newCredential.username || null,
          password: passwordToStore,
          encrypted_password: encryptedPassword,
          is_encrypted: isEncrypted,
          encryption_key_id: encryptionKeyId,
          url: newCredential.url || null,
          notes: newCredential.notes || null,
          category: newCredential.category,
          expires_at: newCredential.expiresAt?.toISOString() || null,
          created_by: user.id
        });
      
      if (error) throw error;
      
      toast.success('Credential added');
      setNewCredential({ 
        name: '', 
        username: '', 
        password: '', 
        url: '', 
        notes: '', 
        category: 'general',
        expiresAt: null,
        encryptPassword: false,
      });
      setShowAddForm(false);
      await fetchCredentials();
    } catch (error) {
      console.error('Error adding credential:', error);
      toast.error('Failed to add credential');
    }
  };

  const handleDeleteCredential = async (id: string) => {
    try {
      await logAccess(id, 'delete');
      const { error } = await supabase
        .from('project_credentials')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      toast.success('Credential deleted');
      await fetchCredentials();
    } catch (error) {
      console.error('Error deleting credential:', error);
      toast.error('Failed to delete credential');
    }
  };

  const handleDeleteCode = async (id: string) => {
    try {
      const { error } = await supabase
        .from('credential_access_codes')
        .delete()
        .eq('id', id);
      
      if (error) throw error;
      
      toast.success('Code deleted');
      await fetchAccessCodes();
    } catch (error) {
      console.error('Error deleting code:', error);
      toast.error('Failed to delete code');
    }
  };

  const copyToClipboard = async (text: string, label: string, credentialId?: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
    if (credentialId) {
      await logAccess(credentialId, label === 'Password' ? 'copy_password' : 'copy_username');
    }
  };

  const togglePasswordVisibility = async (cred: Credential) => {
    const isShowing = showPasswords[cred.id];
    
    if (!isShowing && cred.is_encrypted && cred.encrypted_password && !decryptedPasswords[cred.id]) {
      try {
        const { encrypted, iv } = JSON.parse(cred.encrypted_password);
        const decrypted = await decryptPassword(encrypted, iv);
        setDecryptedPasswords(prev => ({ ...prev, [cred.id]: decrypted }));
        await logAccess(cred.id, 'view');
      } catch (error) {
        console.error('Error decrypting password:', error);
        toast.error('Failed to decrypt password');
        return;
      }
    } else if (!isShowing) {
      await logAccess(cred.id, 'view');
    }
    
    setShowPasswords(prev => ({ ...prev, [cred.id]: !prev[cred.id] }));
  };

  const handleGeneratePassword = () => {
    try {
      const password = generatePassword(passwordGenOptions);
      setNewCredential(prev => ({ ...prev, password }));
      setShowPasswordGenerator(false);
      toast.success('Password generated');
    } catch (error) {
      toast.error('Failed to generate password');
    }
  };

  const handleExportCredentials = () => {
    try {
      const dataStr = exportCredentials(credentials);
      const dataBlob = new Blob([dataStr], { type: 'application/json' });
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `credentials_${projectId}_${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success('Credentials exported');
    } catch (error) {
      toast.error('Failed to export credentials');
    }
  };

  const handleImportCredentials = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const imported = importCredentials(text);
      
      if (!user) return;

      for (const cred of imported) {
        await supabase
          .from('project_credentials')
          .insert({
            project_id: projectId,
            name: cred.name,
            username: cred.username,
            password: cred.password,
            url: cred.url,
            notes: cred.notes,
            category: cred.category,
            expires_at: cred.expires_at,
            created_by: user.id
          });
      }

      toast.success(`${imported.length} credentials imported`);
      await fetchCredentials();
      event.target.value = ''; // Reset input
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to import credentials');
    }
  };

  const handleShareCredential = async (sharedWithUserId: string, permission: 'view' | 'edit', expiresAt?: Date) => {
    if (!selectedCredential || !user) return;

    try {
      const { error } = await supabase
        .from('credential_shares')
        .insert({
          credential_id: selectedCredential,
          shared_with_user_id: sharedWithUserId,
          shared_by_user_id: user.id,
          permission,
          expires_at: expiresAt?.toISOString() || null,
        });

      if (error) throw error;

      await logAccess(selectedCredential, 'share');
      toast.success('Credential shared');
      setShowShareDialog(false);
      await fetchShares();
    } catch (error: any) {
      console.error('Error sharing credential:', error);
      if (error?.code === '23505') {
        toast.error('This credential is already shared with this user');
      } else {
        toast.error('Failed to share credential');
      }
    }
  };

  const filteredCredentials = useMemo(() => {
    return credentials.filter(cred => {
      const matchesSearch = !searchQuery || 
        cred.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cred.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cred.url?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cred.notes?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cred.category?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = selectedCategory === 'all' || cred.category === selectedCategory;
      
      return matchesSearch && matchesCategory;
    });
  }, [credentials, searchQuery, selectedCategory]);

  const getPasswordDisplay = (cred: Credential) => {
    if (!cred.password && !cred.encrypted_password) return '••••••••';
    if (showPasswords[cred.id]) {
      if (cred.is_encrypted && decryptedPasswords[cred.id]) {
        return decryptedPasswords[cred.id];
      }
      return cred.password || '••••••••';
    }
    return '••••••••';
  };

  const isExpired = (expiresAt: string | null) => {
    if (!expiresAt) return false;
    return new Date(expiresAt) < new Date();
  };

  const getDaysUntilExpiry = (expiresAt: string | null) => {
    if (!expiresAt) return null;
    const days = Math.ceil((new Date(expiresAt).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
    return days;
  };

  if (loading) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              Credentials
            </DialogTitle>
          </DialogHeader>
          <div className="flex items-center justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (!hasAccess && !isAdmin) {
    return (
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" />
              Protected Credentials
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 pt-4">
            <p className="text-sm text-muted-foreground">
              This area contains sensitive information. Enter your access code to continue.
            </p>
            <div className="space-y-2">
              <Label>Access Code</Label>
              <Input
                placeholder="Enter your access code"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value.toUpperCase())}
                className="font-mono tracking-wider"
              />
            </div>
            <Button onClick={handleVerifyCode} className="w-full">
              Verify Code
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              Contact the project administrator to request an access code.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Key className="h-5 w-5" />
              Project Credentials
              {isAdmin && (
                <Badge variant="secondary" className="ml-2">Admin</Badge>
              )}
            </div>
            <div className="flex gap-2">
              {isAdmin && (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportCredentials}
                  >
                    <Download className="h-4 w-4 mr-1" />
                    Export
                  </Button>
                  <label>
                    <Button variant="outline" size="sm" asChild>
                      <span>
                        <Upload className="h-4 w-4 mr-1" />
                        Import
                      </span>
                    </Button>
                    <input
                      type="file"
                      accept=".json"
                      onChange={handleImportCredentials}
                      className="hidden"
                    />
                  </label>
                </>
              )}
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="credentials">Credentials</TabsTrigger>
            {isAdmin && <TabsTrigger value="codes">Access Codes</TabsTrigger>}
            <TabsTrigger value="shares">Shares</TabsTrigger>
            <TabsTrigger value="logs">Access Logs</TabsTrigger>
          </TabsList>

          <TabsContent value="credentials" className="space-y-4">
            {/* Search and Filter */}
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search credentials..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8"
                />
              </div>
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories.map(cat => (
                    <SelectItem key={cat} value={cat}>
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Add Credential Form */}
            {isAdmin && (
              <div>
                {showAddForm ? (
                  <Card className="p-4 space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <Label className="text-xs">Name *</Label>
                        <Input
                          placeholder="e.g., GitHub Token"
                          value={newCredential.name}
                          onChange={(e) => setNewCredential(prev => ({ ...prev, name: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Category</Label>
                        <Select
                          value={newCredential.category}
                          onValueChange={(v) => setNewCredential(prev => ({ ...prev, category: v }))}
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {categories.map(cat => (
                              <SelectItem key={cat} value={cat}>
                                {cat.charAt(0).toUpperCase() + cat.slice(1)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">URL</Label>
                        <Input
                          placeholder="https://..."
                          value={newCredential.url}
                          onChange={(e) => setNewCredential(prev => ({ ...prev, url: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Username</Label>
                        <Input
                          placeholder="Username"
                          value={newCredential.username}
                          onChange={(e) => setNewCredential(prev => ({ ...prev, username: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <Label className="text-xs">Password / Token</Label>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowPasswordGenerator(true)}
                          >
                            <RefreshCw className="h-3 w-3 mr-1" />
                            Generate
                          </Button>
                        </div>
                        <Input
                          type="password"
                          placeholder="••••••••"
                          value={newCredential.password}
                          onChange={(e) => setNewCredential(prev => ({ ...prev, password: e.target.value }))}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-xs">Expires At</Label>
                        <Popover>
                          <PopoverTrigger asChild>
                            <Button
                              variant="outline"
                              className={cn(
                                "w-full justify-start text-left font-normal",
                                !newCredential.expiresAt && "text-muted-foreground"
                              )}
                            >
                              <Calendar className="mr-2 h-4 w-4" />
                              {newCredential.expiresAt ? format(newCredential.expiresAt, 'PPP') : 'No expiry'}
                            </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <CalendarComponent
                              mode="single"
                              selected={newCredential.expiresAt || undefined}
                              onSelect={(date) => setNewCredential(prev => ({ ...prev, expiresAt: date || null }))}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Notes</Label>
                      <Textarea
                        placeholder="Additional notes..."
                        value={newCredential.notes}
                        onChange={(e) => setNewCredential(prev => ({ ...prev, notes: e.target.value }))}
                        rows={2}
                      />
                    </div>
                    <div className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        id="encrypt"
                        checked={newCredential.encryptPassword}
                        onChange={(e) => setNewCredential(prev => ({ ...prev, encryptPassword: e.target.checked }))}
                        className="h-4 w-4"
                      />
                      <Label htmlFor="encrypt" className="text-xs flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        Encrypt password
                      </Label>
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                        Cancel
                      </Button>
                      <Button size="sm" onClick={handleAddCredential}>
                        Save Credential
                      </Button>
                    </div>
                  </Card>
                ) : (
                  <Button variant="outline" size="sm" onClick={() => setShowAddForm(true)}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add Credential
                  </Button>
                )}
              </div>
            )}

            {/* Credentials List */}
            <ScrollArea className="max-h-[50vh]">
              {filteredCredentials.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Key className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>No credentials found</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredCredentials.map((cred) => {
                    const expired = isExpired(cred.expires_at);
                    const daysUntilExpiry = getDaysUntilExpiry(cred.expires_at);
                    // Calculate password strength only if password is visible and not encrypted
                    const passwordToCheck = showPasswords[cred.id] && !cred.is_encrypted 
                      ? cred.password 
                      : showPasswords[cred.id] && cred.is_encrypted && decryptedPasswords[cred.id]
                      ? decryptedPasswords[cred.id]
                      : null;
                    const passwordStrength = passwordToCheck ? calculatePasswordStrength(passwordToCheck) : 0;

                    return (
                      <Card key={cred.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-2">
                              <h4 className="font-medium">{cred.name}</h4>
                              {cred.category && (
                                <Badge variant="outline" className="text-xs">
                                  <Tag className="h-3 w-3 mr-1" />
                                  {cred.category}
                                </Badge>
                              )}
                              {cred.is_encrypted && (
                                <Badge variant="secondary" className="text-xs">
                                  <Lock className="h-3 w-3 mr-1" />
                                  Encrypted
                                </Badge>
                              )}
                              {expired && (
                                <Badge variant="destructive" className="text-xs">
                                  <AlertCircle className="h-3 w-3 mr-1" />
                                  Expired
                                </Badge>
                              )}
                              {!expired && daysUntilExpiry !== null && daysUntilExpiry <= 7 && (
                                <Badge variant="warning" className="text-xs">
                                  <Clock className="h-3 w-3 mr-1" />
                                  Expires in {daysUntilExpiry} day{daysUntilExpiry !== 1 ? 's' : ''}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <div className="flex gap-1">
                            {isAdmin && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => {
                                    setSelectedCredential(cred.id);
                                    fetchShares();
                                    setShowShareDialog(true);
                                  }}
                                  title="Share credential"
                                >
                                  <Share2 className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7"
                                  onClick={() => {
                                    setSelectedCredential(cred.id);
                                    fetchAccessLogs();
                                    setActiveTab('logs');
                                  }}
                                  title="View access logs"
                                >
                                  <History className="h-4 w-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-destructive"
                                  onClick={() => handleDeleteCredential(cred.id)}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </>
                            )}
                          </div>
                        </div>
                        
                        {cred.url && (
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground w-20">URL:</span>
                            <a href={cred.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate flex-1">
                              {cred.url}
                            </a>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(cred.url!, 'URL', cred.id)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        
                        {cred.username && (
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground w-20">Username:</span>
                            <span className="font-mono flex-1">{cred.username}</span>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(cred.username!, 'Username', cred.id)}>
                              <Copy className="h-3 w-3" />
                            </Button>
                          </div>
                        )}
                        
                        {(cred.password || cred.encrypted_password) && (
                          <div className="flex items-center gap-2 text-sm">
                            <span className="text-muted-foreground w-20">Password:</span>
                            <span className="font-mono flex-1">{getPasswordDisplay(cred)}</span>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePasswordVisibility(cred)}>
                              {showPasswords[cred.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                            </Button>
                            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => {
                              const pwd = cred.is_encrypted && decryptedPasswords[cred.id] 
                                ? decryptedPasswords[cred.id] 
                                : cred.password;
                              if (pwd) copyToClipboard(pwd, 'Password', cred.id);
                            }}>
                              <Copy className="h-3 w-3" />
                            </Button>
                            {passwordStrength > 0 && (
                              <Badge variant={passwordStrength >= 70 ? 'success' : passwordStrength >= 40 ? 'warning' : 'destructive'} className="text-xs">
                                {passwordStrength >= 70 ? 'Strong' : passwordStrength >= 40 ? 'Medium' : 'Weak'}
                              </Badge>
                            )}
                          </div>
                        )}
                        
                        {cred.notes && (
                          <div className="text-sm mt-2 pt-2 border-t">
                            <p className="text-muted-foreground">{cred.notes}</p>
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </ScrollArea>
          </TabsContent>

          <TabsContent value="codes" className="space-y-4">
            {isAdmin && (
              <>
                <div className="flex justify-between items-center">
                  <p className="text-sm text-muted-foreground">
                    Generate access codes for team members. Each code is valid for 24 hours.
                  </p>
                  <Button size="sm" onClick={handleGenerateCode}>
                    <Plus className="h-4 w-4 mr-1" />
                    Generate Code
                  </Button>
                </div>

                <ScrollArea className="max-h-[50vh]">
                  {accessCodes.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Clock className="h-10 w-10 mx-auto mb-2 opacity-50" />
                      <p>No access codes generated yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {accessCodes.map((code) => {
                        const isExpired = new Date(code.expires_at) < new Date();
                        const isUsed = !!code.used_by;
                        
                        return (
                          <Card key={code.id} className={`p-3 flex items-center justify-between ${isExpired || isUsed ? 'opacity-50' : ''}`}>
                            <div className="flex items-center gap-3">
                              <code className="font-mono text-lg font-bold tracking-wider">{code.code}</code>
                              <div className="text-xs text-muted-foreground">
                                {isUsed ? (
                                  <Badge variant="warning">Used</Badge>
                                ) : isExpired ? (
                                  <Badge variant="destructive">Expired</Badge>
                                ) : (
                                  <Badge variant="success">Active</Badge>
                                )}
                                <span className="mx-1">•</span>
                                Expires: {format(new Date(code.expires_at), 'PPp')}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {!isUsed && !isExpired && (
                                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => copyToClipboard(code.code, 'Code')}>
                                  <Copy className="h-4 w-4" />
                                </Button>
                              )}
                              <Button variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => handleDeleteCode(code.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}
                </ScrollArea>
              </>
            )}
          </TabsContent>

          <TabsContent value="shares" className="space-y-4">
            <div className="space-y-4">
              <div>
                <Label>Select Credential</Label>
                <Select 
                  value={selectedCredential || ''} 
                  onValueChange={(value) => {
                    setSelectedCredential(value);
                    if (value) {
                      fetchShares(value);
                    } else {
                      setShares([]);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a credential..." />
                  </SelectTrigger>
                  <SelectContent>
                    {credentials.map(cred => (
                      <SelectItem key={cred.id} value={cred.id}>
                        {cred.name} {cred.category && `(${cred.category})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedCredential && (
                <>
                  <div className="flex justify-between items-center">
                    <p className="text-sm text-muted-foreground">
                      Manage credential shares with team members.
                    </p>
                    <Button size="sm" onClick={() => setShowShareDialog(true)}>
                      <Plus className="h-4 w-4 mr-1" />
                      Share
                    </Button>
                  </div>
                  <ScrollArea className="max-h-[50vh]">
                    {shares.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <Share2 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                        <p>No shares yet for this credential</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {shares.map((share) => (
                          <Card key={share.id} className="p-3 flex items-center justify-between">
                            <div>
                              <p className="font-medium">{share.shared_with_user?.name || share.shared_with_user?.email}</p>
                              <p className="text-xs text-muted-foreground">
                                Permission: {share.permission} • Shared {format(new Date(share.created_at), 'PPp')}
                                {share.expires_at && ` • Expires ${format(new Date(share.expires_at), 'PPp')}`}
                              </p>
                            </div>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-7 w-7 text-destructive"
                              onClick={async () => {
                                try {
                                  await supabase
                                    .from('credential_shares')
                                    .delete()
                                    .eq('id', share.id);
                                  toast.success('Share removed');
                                  await fetchShares();
                                } catch (error) {
                                  toast.error('Failed to remove share');
                                }
                              }}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </Card>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </>
              )}
              {!selectedCredential && (
                <div className="text-center py-8 text-muted-foreground">
                  <Share2 className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>Select a credential to view and manage shares</p>
                </div>
              )}
            </div>
          </TabsContent>

          <TabsContent value="logs" className="space-y-4">
            <div className="space-y-4">
              <div>
                <Label>Select Credential</Label>
                <Select 
                  value={selectedCredential || ''} 
                  onValueChange={(value) => {
                    setSelectedCredential(value);
                    if (value) {
                      fetchAccessLogs(value);
                    } else {
                      setAccessLogs([]);
                    }
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a credential..." />
                  </SelectTrigger>
                  <SelectContent>
                    {credentials.map(cred => (
                      <SelectItem key={cred.id} value={cred.id}>
                        {cred.name} {cred.category && `(${cred.category})`}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {selectedCredential && (
                <ScrollArea className="max-h-[50vh]">
                  {accessLogs.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <History className="h-10 w-10 mx-auto mb-2 opacity-50" />
                      <p>No access logs yet for this credential</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {accessLogs.map((log) => (
                        <Card key={log.id} className="p-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="font-medium">{log.user?.name || log.user?.email || 'Unknown User'}</p>
                              <p className="text-xs text-muted-foreground">
                                {log.action} • {format(new Date(log.accessed_at), 'PPp')}
                              </p>
                            </div>
                            <Badge variant="outline">{log.action}</Badge>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              )}
              {!selectedCredential && (
                <div className="text-center py-8 text-muted-foreground">
                  <History className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>Select a credential to view access logs</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>

        {/* Password Generator Dialog */}
        {showPasswordGenerator && (
          <Dialog open={showPasswordGenerator} onOpenChange={setShowPasswordGenerator}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Password Generator</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Length: {passwordGenOptions.length}</Label>
                  <input
                    type="range"
                    min="8"
                    max="64"
                    value={passwordGenOptions.length}
                    onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, length: parseInt(e.target.value) }))}
                    className="w-full"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={passwordGenOptions.includeUppercase}
                      onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, includeUppercase: e.target.checked }))}
                    />
                    <span>Include Uppercase</span>
                  </Label>
                  <Label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={passwordGenOptions.includeLowercase}
                      onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, includeLowercase: e.target.checked }))}
                    />
                    <span>Include Lowercase</span>
                  </Label>
                  <Label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={passwordGenOptions.includeNumbers}
                      onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, includeNumbers: e.target.checked }))}
                    />
                    <span>Include Numbers</span>
                  </Label>
                  <Label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={passwordGenOptions.includeSymbols}
                      onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, includeSymbols: e.target.checked }))}
                    />
                    <span>Include Symbols</span>
                  </Label>
                  <Label className="flex items-center space-x-2">
                    <input
                      type="checkbox"
                      checked={passwordGenOptions.excludeSimilar}
                      onChange={(e) => setPasswordGenOptions(prev => ({ ...prev, excludeSimilar: e.target.checked }))}
                    />
                    <span>Exclude Similar Characters</span>
                  </Label>
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" onClick={() => setShowPasswordGenerator(false)}>
                    Cancel
                  </Button>
                  <Button onClick={handleGeneratePassword}>
                    Generate
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
        )}

        {/* Share Dialog */}
        {showShareDialog && selectedCredential && (
          <Dialog open={showShareDialog} onOpenChange={setShowShareDialog}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Share Credential</DialogTitle>
              </DialogHeader>
              <ShareCredentialDialog
                credentialId={selectedCredential}
                onShare={async (userId, permission, expiresAt) => {
                  await handleShareCredential(userId, permission, expiresAt);
                }}
                onClose={() => setShowShareDialog(false)}
              />
            </DialogContent>
          </Dialog>
        )}
      </DialogContent>
    </Dialog>
  );
}
