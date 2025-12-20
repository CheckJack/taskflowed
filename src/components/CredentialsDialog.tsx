import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';
import { Key, Plus, Trash2, Eye, EyeOff, Copy, Clock, Users, ShieldCheck } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Card } from '@/components/ui/card';

interface Credential {
  id: string;
  name: string;
  username: string | null;
  password: string | null;
  url: string | null;
  notes: string | null;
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

interface CredentialsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: string;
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
  const [activeTab, setActiveTab] = useState<'credentials' | 'codes'>('credentials');
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCredential, setNewCredential] = useState({
    name: '',
    username: '',
    password: '',
    url: '',
    notes: ''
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

  const handleVerifyCode = async () => {
    if (!accessCode.trim() || !user) return;
    
    try {
      // Find the code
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
      
      // Mark code as used
      await supabase
        .from('credential_access_codes')
        .update({ 
          used_by: user.id, 
          used_at: new Date().toISOString() 
        })
        .eq('id', codeData.id);
      
      // Create access grant (24h from now)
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
      // Generate random 8-char code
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
      const { error } = await supabase
        .from('project_credentials')
        .insert({
          project_id: projectId,
          name: newCredential.name,
          username: newCredential.username || null,
          password: newCredential.password || null,
          url: newCredential.url || null,
          notes: newCredential.notes || null,
          created_by: user.id
        });
      
      if (error) throw error;
      
      toast.success('Credential added');
      setNewCredential({ name: '', username: '', password: '', url: '', notes: '' });
      setShowAddForm(false);
      await fetchCredentials();
    } catch (error) {
      console.error('Error adding credential:', error);
      toast.error('Failed to add credential');
    }
  };

  const handleDeleteCredential = async (id: string) => {
    try {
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

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const togglePasswordVisibility = (id: string) => {
    setShowPasswords(prev => ({ ...prev, [id]: !prev[id] }));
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

  // Access code entry screen for non-admin users without access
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
      <DialogContent className="sm:max-w-2xl max-h-[85vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="h-5 w-5" />
            Project Credentials
            {isAdmin && (
              <span className="ml-2 text-xs bg-primary/20 text-primary px-2 py-0.5 rounded-full">
                Admin
              </span>
            )}
          </DialogTitle>
        </DialogHeader>

        {isAdmin && (
          <div className="flex gap-2 border-b pb-2">
            <Button
              variant={activeTab === 'credentials' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('credentials')}
            >
              <Key className="h-4 w-4 mr-1" />
              Credentials
            </Button>
            <Button
              variant={activeTab === 'codes' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setActiveTab('codes')}
            >
              <Users className="h-4 w-4 mr-1" />
              Access Codes
            </Button>
          </div>
        )}

        <ScrollArea className="max-h-[60vh]">
          {activeTab === 'credentials' && (
            <div className="space-y-4">
              {isAdmin && (
                <div>
                  {showAddForm ? (
                    <Card className="p-4 space-y-3">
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
                          <Label className="text-xs">Password / Token</Label>
                          <Input
                            type="password"
                            placeholder="••••••••"
                            value={newCredential.password}
                            onChange={(e) => setNewCredential(prev => ({ ...prev, password: e.target.value }))}
                          />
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

              {credentials.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Key className="h-10 w-10 mx-auto mb-2 opacity-50" />
                  <p>No credentials stored yet</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {credentials.map((cred) => (
                    <Card key={cred.id} className="p-4 space-y-2">
                      <div className="flex items-start justify-between">
                        <h4 className="font-medium">{cred.name}</h4>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-destructive"
                            onClick={() => handleDeleteCredential(cred.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                      
                      {cred.url && (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-muted-foreground w-20">URL:</span>
                          <a href={cred.url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline truncate">
                            {cred.url}
                          </a>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(cred.url!, 'URL')}>
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                      
                      {cred.username && (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-muted-foreground w-20">Username:</span>
                          <span className="font-mono">{cred.username}</span>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(cred.username!, 'Username')}>
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                      
                      {cred.password && (
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-muted-foreground w-20">Password:</span>
                          <span className="font-mono">
                            {showPasswords[cred.id] ? cred.password : '••••••••'}
                          </span>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => togglePasswordVisibility(cred.id)}>
                            {showPasswords[cred.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                          </Button>
                          <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(cred.password!, 'Password')}>
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      )}
                      
                      {cred.notes && (
                        <div className="text-sm mt-2 pt-2 border-t">
                          <p className="text-muted-foreground">{cred.notes}</p>
                        </div>
                      )}
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'codes' && isAdmin && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <p className="text-sm text-muted-foreground">
                  Generate access codes for team members. Each code is valid for 24 hours.
                </p>
                <Button size="sm" onClick={handleGenerateCode}>
                  <Plus className="h-4 w-4 mr-1" />
                  Generate Code
                </Button>
              </div>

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
                              <span className="text-amber-500">Used</span>
                            ) : isExpired ? (
                              <span className="text-destructive">Expired</span>
                            ) : (
                              <span className="text-green-500">Active</span>
                            )}
                            <span className="mx-1">•</span>
                            Expires: {new Date(code.expires_at).toLocaleString()}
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
            </div>
          )}
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}