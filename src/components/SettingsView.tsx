import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
import { 
  User, 
  Lock, 
  Users, 
  Plus, 
  Trash2, 
  Mail,
  Save,
  ArrowLeft,
  Loader2,
  Eye,
  EyeOff,
  Upload,
  X,
  AlertCircle,
  Bell,
  Palette,
  Globe,
  Clock,
  Calendar,
  Keyboard,
  Settings,
  Plug,
  Key,
  Download,
  Database,
  Trash,
  Copy,
  Check
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { api } from '@/lib/api';

interface SettingsViewProps {
  onBack: () => void;
}

interface UserPreferences {
  email_notifications?: {
    task_assigned?: boolean;
    task_completed?: boolean;
    task_due_soon?: boolean;
    task_overdue?: boolean;
    comment_added?: boolean;
    mention?: boolean;
    project_updated?: boolean;
  };
  theme?: 'light' | 'dark' | 'system';
  language?: string;
  timezone?: string;
  date_format?: string;
  time_format?: '12h' | '24h';
  keyboard_shortcuts?: Record<string, string>;
  workspace_settings?: {
    default_view?: string;
    items_per_page?: number;
    auto_save?: boolean;
  };
  data_retention?: {
    days?: number;
    auto_delete?: boolean;
  };
}

export function SettingsView({ onBack }: SettingsViewProps) {
  const { currentUser, users, refreshData } = useApp();
  const { profile } = useAuth();
  const { toast } = useToast();
  
  // Profile state
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [profileEmail, setProfileEmail] = useState(currentUser?.email || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  
  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [showPasswordDialog, setShowPasswordDialog] = useState(false);
  
  // New user creation
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserPassword, setNewUserPassword] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [showNewUserPassword, setShowNewUserPassword] = useState(false);
  const [creatingUser, setCreatingUser] = useState(false);
  
  // Remove user confirmation
  const [userToRemove, setUserToRemove] = useState<string | null>(null);
  const [removingUser, setRemovingUser] = useState(false);
  
  // Validation errors
  const [nameError, setNameError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  
  // Preferences state
  const [preferences, setPreferences] = useState<UserPreferences>({});
  const [loadingPreferences, setLoadingPreferences] = useState(true);
  const [savingPreferences, setSavingPreferences] = useState(false);
  
  // Email notifications
  const [emailNotifications, setEmailNotifications] = useState({
    task_assigned: true,
    task_completed: true,
    task_due_soon: true,
    task_overdue: true,
    comment_added: true,
    mention: true,
    project_updated: true,
  });
  
  // Theme
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  
  // Language
  const [language, setLanguage] = useState('en');
  
  // Timezone
  const [timezone, setTimezone] = useState(Intl.DateTimeFormat().resolvedOptions().timeZone);
  
  // Date/Time format
  const [dateFormat, setDateFormat] = useState('MM/DD/YYYY');
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('12h');
  
  // Keyboard shortcuts
  const [keyboardShortcuts, setKeyboardShortcuts] = useState<Record<string, string>>({
    'create_task': 'Ctrl+K',
    'search': 'Ctrl+F',
    'save': 'Ctrl+S',
    'close': 'Escape',
  });
  const [editingShortcut, setEditingShortcut] = useState<string | null>(null);
  const [newShortcut, setNewShortcut] = useState('');
  
  // Workspace settings
  const [workspaceSettings, setWorkspaceSettings] = useState({
    default_view: 'kanban',
    items_per_page: 25,
    auto_save: true,
  });
  
  // API Keys
  const [apiKeys, setApiKeys] = useState<Array<{ id: string; name: string; key: string; created_at: string }>>([]);
  const [newApiKeyName, setNewApiKeyName] = useState('');
  const [creatingApiKey, setCreatingApiKey] = useState(false);
  const [copiedKeyId, setCopiedKeyId] = useState<string | null>(null);
  
  // Data retention
  const [dataRetention, setDataRetention] = useState({
    days: 365,
    auto_delete: false,
  });
  
  // Account deletion
  const [deletePassword, setDeletePassword] = useState('');
  const [showDeleteAccountDialog, setShowDeleteAccountDialog] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  
  // Export
  const [exporting, setExporting] = useState(false);
  
  const collaborators = users.filter(u => u.id !== currentUser?.id);

  // Load preferences on mount
  useEffect(() => {
    loadPreferences();
  }, []);

  // Load API keys when advanced tab might be accessed
  useEffect(() => {
    // Pre-load API keys in the background
    loadApiKeys();
  }, []);

  // Sync state with currentUser when it changes
  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name || '');
      setProfileEmail(currentUser.email || '');
      setAvatarPreview(null);
    }
  }, [currentUser]);

  // Load user preferences
  const loadPreferences = async () => {
    try {
      const prefs = await api.getUserPreferences();
      setPreferences(prefs);
      
      if (prefs.email_notifications) {
        setEmailNotifications({ ...emailNotifications, ...prefs.email_notifications });
      }
      if (prefs.theme) setTheme(prefs.theme);
      if (prefs.language) setLanguage(prefs.language);
      if (prefs.timezone) setTimezone(prefs.timezone);
      if (prefs.date_format) setDateFormat(prefs.date_format);
      if (prefs.time_format) setTimeFormat(prefs.time_format);
      if (prefs.keyboard_shortcuts) setKeyboardShortcuts(prefs.keyboard_shortcuts);
      if (prefs.workspace_settings) setWorkspaceSettings({ ...workspaceSettings, ...prefs.workspace_settings });
      if (prefs.data_retention) setDataRetention({ ...dataRetention, ...prefs.data_retention });
    } catch (error: any) {
      console.error('Error loading preferences:', error);
    } finally {
      setLoadingPreferences(false);
    }
  };

  // Save preferences
  const savePreferences = async () => {
    setSavingPreferences(true);
    try {
      const prefs: UserPreferences = {
        email_notifications: emailNotifications,
        theme,
        language,
        timezone,
        date_format: dateFormat,
        time_format: timeFormat,
        keyboard_shortcuts: keyboardShortcuts,
        workspace_settings: workspaceSettings,
        data_retention: dataRetention,
      };
      
      await api.updateUserPreferences(prefs);
      setPreferences(prefs);
      
      toast({
        title: 'Preferences Saved',
        description: 'Your preferences have been saved successfully.',
      });
      
      // Apply theme if changed
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else if (theme === 'light') {
        document.documentElement.classList.remove('dark');
      } else {
        // System theme
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }
    } catch (error: any) {
      console.error('Error saving preferences:', error);
      toast({
        title: 'Failed to Save Preferences',
        description: error.message || 'An error occurred while saving your preferences.',
        variant: 'destructive',
      });
    } finally {
      setSavingPreferences(false);
    }
  };

  // Get avatar URL (either preview or current user avatar)
  const getAvatarUrl = () => {
    if (avatarPreview) return avatarPreview;
    if (currentUser?.avatar && currentUser.avatar.startsWith('/uploads/')) {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      return `${API_URL}${currentUser.avatar}`;
    }
    return null;
  };

  // Validate name
  const validateName = (name: string): string => {
    if (!name.trim()) {
      return 'Name cannot be empty';
    }
    if (name.length > 255) {
      return 'Name is too long (max 255 characters)';
    }
    return '';
  };

  // Handle avatar file selection
  const handleAvatarSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Invalid file type',
        description: 'Please select an image file.',
        variant: 'destructive',
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: 'File too large',
        description: 'Avatar must be less than 5MB.',
        variant: 'destructive',
      });
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setAvatarPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Handle avatar upload
  const handleAvatarUpload = async () => {
    const file = avatarInputRef.current?.files?.[0];
    if (!file) {
      toast({
        title: 'No file selected',
        description: 'Please select an image to upload.',
        variant: 'destructive',
      });
      return;
    }

    setUploadingAvatar(true);
    try {
      await api.uploadAvatar(file);
      
      toast({
        title: 'Avatar Updated',
        description: 'Your avatar has been updated successfully.',
      });
      
      setAvatarPreview(null);
      if (avatarInputRef.current) {
        avatarInputRef.current.value = '';
      }
      
      if (refreshData) {
        await refreshData();
      }
    } catch (error: any) {
      console.error('Error uploading avatar:', error);
      toast({
        title: 'Failed to Upload Avatar',
        description: error.message || 'An error occurred while uploading your avatar.',
        variant: 'destructive',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handle profile save
  const handleSaveProfile = async () => {
    const nameErr = validateName(profileName);
    if (nameErr) {
      setNameError(nameErr);
      toast({
        title: 'Validation Error',
        description: nameErr,
        variant: 'destructive',
      });
      return;
    }

    setNameError('');
    setSavingProfile(true);

    try {
      await api.updateProfile({ name: profileName.trim() });
      
      toast({
        title: 'Profile Updated',
        description: 'Your profile information has been saved successfully.',
      });
      
      if (refreshData) {
        await refreshData();
      }
    } catch (error: any) {
      console.error('Error updating profile:', error);
      toast({
        title: 'Failed to Update Profile',
        description: error.message || 'An error occurred while updating your profile.',
        variant: 'destructive',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Validate password change
  const validatePasswordChange = (): string => {
    if (!currentPassword) {
      return 'Current password is required';
    }
    if (!newPassword) {
      return 'New password is required';
    }
    if (newPassword.length < 8) {
      return 'New password must be at least 8 characters';
    }
    if (newPassword !== confirmPassword) {
      return 'Passwords do not match';
    }
    if (currentPassword === newPassword) {
      return 'New password must be different from current password';
    }
    return '';
  };

  // Handle password change confirmation
  const handlePasswordChangeConfirm = async () => {
    const error = validatePasswordChange();
    if (error) {
      setPasswordError(error);
      toast({
        title: 'Validation Error',
        description: error,
        variant: 'destructive',
      });
      setShowPasswordDialog(false);
      return;
    }

    setPasswordError('');
    setChangingPassword(true);
    setShowPasswordDialog(false);

    try {
      await api.changePassword(currentPassword, newPassword);
      
      toast({
        title: 'Password Changed',
        description: 'Your password has been updated successfully.',
      });
      
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error: any) {
      console.error('Error changing password:', error);
      toast({
        title: 'Failed to Change Password',
        description: error.message || 'An error occurred while changing your password. Please check your current password.',
        variant: 'destructive',
      });
    } finally {
      setChangingPassword(false);
    }
  };

  // Handle create user
  const handleCreateUser = async () => {
    if (!newUserEmail.trim() || !newUserPassword.trim() || !newUserName.trim()) {
      toast({
        title: 'Missing Fields',
        description: 'Please fill in all fields.',
        variant: 'destructive',
      });
      return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(newUserEmail)) {
      toast({
        title: 'Invalid Email',
        description: 'Please enter a valid email address.',
        variant: 'destructive',
      });
      return;
    }

    if (newUserPassword.length < 6) {
      toast({
        title: 'Password Too Short',
        description: 'Password must be at least 6 characters.',
        variant: 'destructive',
      });
      return;
    }

    const nameErr = validateName(newUserName);
    if (nameErr) {
      toast({
        title: 'Invalid Name',
        description: nameErr,
        variant: 'destructive',
      });
      return;
    }

    setCreatingUser(true);
    
    try {
      await api.signUp(newUserEmail, newUserPassword, newUserName.trim());

      toast({
        title: 'User Created',
        description: `User ${newUserEmail} has been created successfully.`,
      });
      
      setNewUserEmail('');
      setNewUserPassword('');
      setNewUserName('');
      
      if (refreshData) {
        await refreshData();
      }
    } catch (error: any) {
      let message = error.message || 'Unknown error occurred';
      
      if (message.includes('already registered') || message.includes('already exists') || message.includes('User already exists')) {
        message = 'This email is already registered.';
      }
      
      console.error('Error creating user:', error);
      toast({
        title: 'Failed to Create User',
        description: message,
        variant: 'destructive',
      });
    } finally {
      setCreatingUser(false);
    }
  };

  // Handle remove collaborator confirmation
  const handleRemoveCollaboratorConfirm = async () => {
    if (!userToRemove) return;

    setRemovingUser(true);
    try {
      toast({
        title: 'Feature Not Available',
        description: 'User deletion requires admin access and is not yet implemented.',
        variant: 'destructive',
      });
      setUserToRemove(null);
    } catch (error: any) {
      console.error('Error removing user:', error);
      toast({
        title: 'Failed to Remove User',
        description: error.message || 'An error occurred while removing the user.',
        variant: 'destructive',
      });
    } finally {
      setRemovingUser(false);
    }
  };

  // Load API keys
  const loadApiKeys = async () => {
    try {
      const keys = await api.getApiKeys();
      setApiKeys(keys);
    } catch (error: any) {
      console.error('Error loading API keys:', error);
    }
  };

  // Create API key
  const handleCreateApiKey = async () => {
    if (!newApiKeyName.trim()) {
      toast({
        title: 'Name Required',
        description: 'Please enter a name for the API key.',
        variant: 'destructive',
      });
      return;
    }

    setCreatingApiKey(true);
    try {
      const result = await api.createApiKey(newApiKeyName.trim());
      setNewApiKeyName('');
      await loadApiKeys();
      toast({
        title: 'API Key Created',
        description: 'Your API key has been created. Make sure to copy it now as it won\'t be shown again.',
      });
    } catch (error: any) {
      console.error('Error creating API key:', error);
      toast({
        title: 'Failed to Create API Key',
        description: error.message || 'An error occurred while creating the API key.',
        variant: 'destructive',
      });
    } finally {
      setCreatingApiKey(false);
    }
  };

  // Delete API key
  const handleDeleteApiKey = async (keyId: string) => {
    try {
      await api.deleteApiKey(keyId);
      await loadApiKeys();
      toast({
        title: 'API Key Deleted',
        description: 'The API key has been deleted successfully.',
      });
    } catch (error: any) {
      console.error('Error deleting API key:', error);
      toast({
        title: 'Failed to Delete API Key',
        description: error.message || 'An error occurred while deleting the API key.',
        variant: 'destructive',
      });
    }
  };

  // Copy API key
  const handleCopyApiKey = (key: string) => {
    navigator.clipboard.writeText(key);
    toast({
      title: 'Copied',
      description: 'API key copied to clipboard.',
    });
  };

  // Export data
  const handleExportData = async (format: 'json' | 'csv') => {
    setExporting(true);
    try {
      await api.exportData(format);
      toast({
        title: 'Export Started',
        description: `Your data is being exported in ${format.toUpperCase()} format.`,
      });
    } catch (error: any) {
      console.error('Error exporting data:', error);
      toast({
        title: 'Export Failed',
        description: error.message || 'An error occurred while exporting your data.',
        variant: 'destructive',
      });
    } finally {
      setExporting(false);
    }
  };

  // Delete account
  const handleDeleteAccount = async () => {
    if (!deletePassword) {
      toast({
        title: 'Password Required',
        description: 'Please enter your password to confirm account deletion.',
        variant: 'destructive',
      });
      return;
    }

    setDeletingAccount(true);
    try {
      await api.deleteAccount(deletePassword);
      toast({
        title: 'Account Deleted',
        description: 'Your account has been deleted successfully.',
      });
      // Redirect to login or home
      window.location.href = '/';
    } catch (error: any) {
      console.error('Error deleting account:', error);
      toast({
        title: 'Failed to Delete Account',
        description: error.message || 'An error occurred while deleting your account.',
        variant: 'destructive',
      });
    } finally {
      setDeletingAccount(false);
      setShowDeleteAccountDialog(false);
      setDeletePassword('');
    }
  };

  // Get timezones list
  const timezones = Intl.supportedValuesOf('timeZone');

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  if (!currentUser) return null;

  const avatarUrl = getAvatarUrl();

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-4 sm:p-6 space-y-4 sm:space-y-6 max-w-6xl mx-auto"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onBack}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          <p className="text-muted-foreground">Manage your account and preferences</p>
        </div>
      </motion.div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="grid w-full grid-cols-4 lg:grid-cols-6 mb-6">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="appearance">Appearance</TabsTrigger>
          <TabsTrigger value="preferences">Preferences</TabsTrigger>
          <TabsTrigger value="workspace">Workspace</TabsTrigger>
          <TabsTrigger value="advanced">Advanced</TabsTrigger>
        </TabsList>

        {/* Profile Tab */}
        <TabsContent value="profile" className="space-y-6">
          {/* Profile Section */}
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <User className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Profile Information</h2>
                <p className="text-sm text-muted-foreground">Update your personal details</p>
              </div>
            </div>

            <div className="space-y-4">
              {/* Avatar Section */}
              <div className="flex items-center gap-4">
                <div className="relative">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt="Avatar"
                      className="w-16 h-16 rounded-full object-cover border-2 border-border"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-[hsl(180_70%_45%)] flex items-center justify-center text-xl font-semibold text-primary-foreground border-2 border-border">
                      {currentUser.avatar || currentUser.name?.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                  {avatarPreview && (
                    <button
                      onClick={() => {
                        setAvatarPreview(null);
                        if (avatarInputRef.current) {
                          avatarInputRef.current.value = '';
                        }
                      }}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center hover:bg-destructive/90"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>
                <div className="flex-1 space-y-2">
                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                    onChange={handleAvatarSelect}
                    className="hidden"
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => avatarInputRef.current?.click()}
                      disabled={uploadingAvatar}
                    >
                      <Upload className="w-4 h-4" />
                      {avatarPreview ? 'Change' : 'Upload'} Avatar
                    </Button>
                    {avatarPreview && (
                      <Button
                        variant="default"
                        size="sm"
                        onClick={handleAvatarUpload}
                        disabled={uploadingAvatar}
                      >
                        {uploadingAvatar ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Save className="w-4 h-4" />
                            Save Avatar
                          </>
                        )}
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    JPEG, PNG, GIF, or WebP. Max 5MB.
                  </p>
                </div>
              </div>

              {/* Profile Form */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="profileName">Full Name *</Label>
                  <Input
                    id="profileName"
                    value={profileName}
                    onChange={(e) => {
                      setProfileName(e.target.value);
                      if (nameError) setNameError('');
                    }}
                    className={nameError ? 'border-destructive' : ''}
                  />
                  {nameError && (
                    <p className="text-xs text-destructive flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      {nameError}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="profileEmail">Email Address</Label>
                  <Input
                    id="profileEmail"
                    type="email"
                    value={profileEmail}
                    disabled
                    className="bg-muted cursor-not-allowed"
                  />
                  <p className="text-xs text-muted-foreground">
                    Email cannot be changed
                  </p>
                </div>
              </div>

              <Button
                onClick={handleSaveProfile}
                className="gap-2"
                disabled={savingProfile || !profileName.trim() || profileName === currentUser?.name}
              >
                {savingProfile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          {/* Password Section */}
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-warning/20 flex items-center justify-center">
                <Lock className="w-5 h-5 text-warning" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Change Password</h2>
                <p className="text-sm text-muted-foreground">Update your security credentials</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="currentPassword">Current Password</Label>
                <div className="relative">
                  <Input
                    id="currentPassword"
                    type={showCurrentPassword ? 'text' : 'password'}
                    value={currentPassword}
                    onChange={(e) => {
                      setCurrentPassword(e.target.value);
                      if (passwordError) setPasswordError('');
                    }}
                    placeholder="Enter current password"
                    className={passwordError ? 'border-destructive pr-10' : 'pr-10'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrentPassword(!showCurrentPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showCurrentPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="newPassword">New Password</Label>
                  <div className="relative">
                    <Input
                      id="newPassword"
                      type={showNewPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => {
                        setNewPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                      }}
                      placeholder="Enter new password"
                      className={passwordError ? 'border-destructive pr-10' : 'pr-10'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowNewPassword(!showNewPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirmPassword">Confirm New Password</Label>
                  <div className="relative">
                    <Input
                      id="confirmPassword"
                      type={showConfirmPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        if (passwordError) setPasswordError('');
                      }}
                      placeholder="Confirm new password"
                      className={passwordError ? 'border-destructive pr-10' : 'pr-10'}
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {passwordError && (
                <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-destructive mt-0.5" />
                  <p className="text-sm text-destructive">{passwordError}</p>
                </div>
              )}

              <Button 
                onClick={() => {
                  const error = validatePasswordChange();
                  if (error) {
                    setPasswordError(error);
                    toast({
                      title: 'Validation Error',
                      description: error,
                      variant: 'destructive',
                    });
                  } else {
                    setShowPasswordDialog(true);
                  }
                }}
                variant="warning"
                disabled={!currentPassword || !newPassword || !confirmPassword || changingPassword}
                className="gap-2"
              >
                {changingPassword ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Changing Password...
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    Change Password
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          {/* Team Members Section */}
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-success/20 flex items-center justify-center">
                <Users className="w-5 h-5 text-success" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Team Members</h2>
                <p className="text-sm text-muted-foreground">Create and manage team members</p>
              </div>
            </div>

            {/* Create New User */}
            <div className="space-y-4 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="Full name"
                    className="pl-10"
                  />
                </div>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="Email address"
                    className="pl-10"
                    type="email"
                  />
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    value={newUserPassword}
                    onChange={(e) => setNewUserPassword(e.target.value)}
                    placeholder="Password"
                    className="pl-10 pr-10"
                    type={showNewUserPassword ? 'text' : 'password'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewUserPassword(!showNewUserPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showNewUserPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              <Button 
                onClick={handleCreateUser} 
                className="gap-2"
                disabled={creatingUser || !newUserName.trim() || !newUserEmail.trim() || !newUserPassword.trim()}
              >
                {creatingUser ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    Create User
                  </>
                )}
              </Button>
            </div>

            <Separator className="mb-4" />

            {/* Team Members List */}
            <div className="space-y-3">
              {collaborators.map((collaborator) => (
                <div
                  key={collaborator.id}
                  className="flex items-center justify-between p-3 bg-secondary/50 rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-sm font-medium">
                      {collaborator.avatar || collaborator.name?.substring(0, 2).toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-foreground">{collaborator.name}</p>
                      <p className="text-sm text-muted-foreground">{collaborator.email}</p>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setUserToRemove(collaborator.id)}
                    className="text-muted-foreground hover:text-destructive"
                    disabled={removingUser}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              ))}

              {collaborators.length === 0 && (
                <div className="text-center py-8 text-muted-foreground">
                  <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p>No team members yet</p>
                  <p className="text-sm">Create team members to collaborate on projects</p>
                </div>
              )}
            </div>
          </motion.div>
        </TabsContent>

        {/* Notifications Tab */}
        <TabsContent value="notifications" className="space-y-6">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Bell className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Email Notifications</h2>
                <p className="text-sm text-muted-foreground">Choose what email notifications you want to receive</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Task Assigned</Label>
                  <p className="text-sm text-muted-foreground">Get notified when a task is assigned to you</p>
                </div>
                <Switch
                  checked={emailNotifications.task_assigned}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, task_assigned: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Task Completed</Label>
                  <p className="text-sm text-muted-foreground">Get notified when a task you're watching is completed</p>
                </div>
                <Switch
                  checked={emailNotifications.task_completed}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, task_completed: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Task Due Soon</Label>
                  <p className="text-sm text-muted-foreground">Get notified when a task is due soon</p>
                </div>
                <Switch
                  checked={emailNotifications.task_due_soon}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, task_due_soon: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Task Overdue</Label>
                  <p className="text-sm text-muted-foreground">Get notified when a task becomes overdue</p>
                </div>
                <Switch
                  checked={emailNotifications.task_overdue}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, task_overdue: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Comment Added</Label>
                  <p className="text-sm text-muted-foreground">Get notified when someone comments on your tasks</p>
                </div>
                <Switch
                  checked={emailNotifications.comment_added}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, comment_added: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Mentioned</Label>
                  <p className="text-sm text-muted-foreground">Get notified when someone mentions you</p>
                </div>
                <Switch
                  checked={emailNotifications.mention}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, mention: checked })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Project Updated</Label>
                  <p className="text-sm text-muted-foreground">Get notified when a project you're part of is updated</p>
                </div>
                <Switch
                  checked={emailNotifications.project_updated}
                  onCheckedChange={(checked) => setEmailNotifications({ ...emailNotifications, project_updated: checked })}
                />
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Preferences
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </TabsContent>

        {/* Appearance Tab */}
        <TabsContent value="appearance" className="space-y-6">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Palette className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Theme Customization</h2>
                <p className="text-sm text-muted-foreground">Customize the appearance of your workspace</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Theme</Label>
                <Select value={theme} onValueChange={(value: 'light' | 'dark' | 'system') => setTheme(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light</SelectItem>
                    <SelectItem value="dark">Dark</SelectItem>
                    <SelectItem value="system">System</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  Choose your preferred theme. System will match your device settings.
                </p>
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Theme
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Globe className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Language & Localization</h2>
                <p className="text-sm text-muted-foreground">Set your preferred language</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Language</Label>
                <Select value={language} onValueChange={setLanguage}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="es">Español</SelectItem>
                    <SelectItem value="fr">Français</SelectItem>
                    <SelectItem value="de">Deutsch</SelectItem>
                    <SelectItem value="it">Italiano</SelectItem>
                    <SelectItem value="pt">Português</SelectItem>
                    <SelectItem value="zh">中文</SelectItem>
                    <SelectItem value="ja">日本語</SelectItem>
                    <SelectItem value="ko">한국어</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Language
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </TabsContent>

        {/* Preferences Tab */}
        <TabsContent value="preferences" className="space-y-6">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Clock className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Timezone Settings</h2>
                <p className="text-sm text-muted-foreground">Set your timezone for accurate time display</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Timezone</Label>
                <Select value={timezone} onValueChange={setTimezone}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="max-h-[300px]">
                    {timezones.map((tz) => (
                      <SelectItem key={tz} value={tz}>{tz}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Timezone
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Calendar className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Date & Time Format</h2>
                <p className="text-sm text-muted-foreground">Customize how dates and times are displayed</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Date Format</Label>
                <Select value={dateFormat} onValueChange={setDateFormat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                    <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                    <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                    <SelectItem value="DD MMM YYYY">DD MMM YYYY</SelectItem>
                    <SelectItem value="MMMM DD, YYYY">MMMM DD, YYYY</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Time Format</Label>
                <Select value={timeFormat} onValueChange={(value: '12h' | '24h') => setTimeFormat(value)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="12h">12-hour (AM/PM)</SelectItem>
                    <SelectItem value="24h">24-hour</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Format
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Keyboard className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Keyboard Shortcuts</h2>
                <p className="text-sm text-muted-foreground">Customize keyboard shortcuts for quick actions</p>
              </div>
            </div>

            <div className="space-y-4">
              {Object.entries(keyboardShortcuts).map(([action, shortcut]) => (
                <div key={action} className="flex items-center justify-between p-4 border rounded-lg">
                  <div>
                    <Label className="capitalize">{action.replace('_', ' ')}</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    {editingShortcut === action ? (
                      <>
                        <Input
                          value={newShortcut}
                          onChange={(e) => setNewShortcut(e.target.value)}
                          placeholder="Press keys..."
                          className="w-32"
                          onKeyDown={(e) => {
                            e.preventDefault();
                            const keys = [];
                            if (e.ctrlKey || e.metaKey) keys.push('Ctrl');
                            if (e.shiftKey) keys.push('Shift');
                            if (e.altKey) keys.push('Alt');
                            if (e.key !== 'Control' && e.key !== 'Shift' && e.key !== 'Alt' && e.key !== 'Meta') {
                              keys.push(e.key);
                            }
                            setNewShortcut(keys.join('+'));
                          }}
                          autoFocus
                        />
                        <Button
                          size="sm"
                          onClick={() => {
                            setKeyboardShortcuts({ ...keyboardShortcuts, [action]: newShortcut });
                            setEditingShortcut(null);
                            setNewShortcut('');
                          }}
                        >
                          <Check className="w-4 h-4" />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingShortcut(null);
                            setNewShortcut('');
                          }}
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </>
                    ) : (
                      <>
                        <kbd className="px-2 py-1 bg-muted rounded text-sm">{shortcut}</kbd>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingShortcut(action);
                            setNewShortcut(shortcut);
                          }}
                        >
                          Edit
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Shortcuts
                  </>
                )}
              </Button>
            </div>
          </motion.div>
        </TabsContent>

        {/* Workspace Tab */}
        <TabsContent value="workspace" className="space-y-6">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Settings className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Workspace Settings</h2>
                <p className="text-sm text-muted-foreground">Configure your workspace preferences</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Default View</Label>
                <Select
                  value={workspaceSettings.default_view}
                  onValueChange={(value) => setWorkspaceSettings({ ...workspaceSettings, default_view: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="kanban">Kanban Board</SelectItem>
                    <SelectItem value="list">List View</SelectItem>
                    <SelectItem value="calendar">Calendar</SelectItem>
                    <SelectItem value="gantt">Gantt Chart</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Items Per Page</Label>
                <Input
                  type="number"
                  min="10"
                  max="100"
                  value={workspaceSettings.items_per_page}
                  onChange={(e) => setWorkspaceSettings({ ...workspaceSettings, items_per_page: parseInt(e.target.value) || 25 })}
                />
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Auto Save</Label>
                  <p className="text-sm text-muted-foreground">Automatically save changes as you work</p>
                </div>
                <Switch
                  checked={workspaceSettings.auto_save}
                  onCheckedChange={(checked) => setWorkspaceSettings({ ...workspaceSettings, auto_save: checked })}
                />
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Settings
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Plug className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Integration Settings</h2>
                <p className="text-sm text-muted-foreground">Connect external services and tools</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <Label>Slack Integration</Label>
                  <Switch />
                </div>
                <p className="text-sm text-muted-foreground">Connect your Slack workspace for notifications</p>
              </div>

              <div className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <Label>Google Calendar</Label>
                  <Switch />
                </div>
                <p className="text-sm text-muted-foreground">Sync tasks and deadlines with Google Calendar</p>
              </div>

              <div className="p-4 border rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <Label>GitHub Integration</Label>
                  <Switch />
                </div>
                <p className="text-sm text-muted-foreground">Link tasks to GitHub issues and pull requests</p>
              </div>

              <p className="text-sm text-muted-foreground">
                More integrations coming soon...
              </p>
            </div>
          </motion.div>
        </TabsContent>

        {/* Advanced Tab */}
        <TabsContent value="advanced" className="space-y-6">
          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Key className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">API Key Management</h2>
                <p className="text-sm text-muted-foreground">Manage API keys for programmatic access</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex gap-2">
                <Input
                  value={newApiKeyName}
                  onChange={(e) => setNewApiKeyName(e.target.value)}
                  placeholder="Enter API key name"
                  className="flex-1"
                />
                <Button onClick={handleCreateApiKey} disabled={creatingApiKey || !newApiKeyName.trim()}>
                  {creatingApiKey ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Creating...
                    </>
                  ) : (
                    <>
                      <Plus className="w-4 h-4" />
                      Create Key
                    </>
                  )}
                </Button>
              </div>

              <div className="space-y-2">
                {apiKeys.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No API keys created yet</p>
                ) : (
                  apiKeys.map((key) => (
                    <div key={key.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div>
                        <p className="font-medium">{key.name}</p>
                        <p className="text-sm text-muted-foreground">
                          Created: {new Date(key.created_at).toLocaleDateString()}
                        </p>
                        {key.key && (
                          <p className="text-xs font-mono text-muted-foreground mt-1">{key.key}</p>
                        )}
                      </div>
                      <div className="flex gap-2">
                        {key.key && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleCopyApiKey(key.key)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => handleDeleteApiKey(key.id)}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Download className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Data Export & Backup</h2>
                <p className="text-sm text-muted-foreground">Export your data for backup or migration</p>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Export all your data including tasks, projects, notes, and settings in your preferred format.
              </p>

              <div className="flex gap-2">
                <Button
                  onClick={() => handleExportData('json')}
                  disabled={exporting}
                  variant="outline"
                  className="gap-2"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Export as JSON
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => handleExportData('csv')}
                  disabled={exporting}
                  variant="outline"
                  className="gap-2"
                >
                  {exporting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Exporting...
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      Export as CSV
                    </>
                  )}
                </Button>
              </div>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-border rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-primary/20 flex items-center justify-center">
                <Database className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Data Retention Policies</h2>
                <p className="text-sm text-muted-foreground">Configure how long to keep your data</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Retention Period (Days)</Label>
                <Input
                  type="number"
                  min="30"
                  max="3650"
                  value={dataRetention.days}
                  onChange={(e) => setDataRetention({ ...dataRetention, days: parseInt(e.target.value) || 365 })}
                />
                <p className="text-xs text-muted-foreground">
                  Data older than this period will be automatically deleted if auto-delete is enabled
                </p>
              </div>

              <div className="flex items-center justify-between p-4 border rounded-lg">
                <div className="space-y-0.5">
                  <Label>Auto Delete Old Data</Label>
                  <p className="text-sm text-muted-foreground">Automatically delete data older than retention period</p>
                </div>
                <Switch
                  checked={dataRetention.auto_delete}
                  onCheckedChange={(checked) => setDataRetention({ ...dataRetention, auto_delete: checked })}
                />
              </div>

              <Button onClick={savePreferences} disabled={savingPreferences} className="gap-2">
                {savingPreferences ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Retention Policy
                  </>
                )}
              </Button>
            </div>
          </motion.div>

          <motion.div variants={itemVariants} className="bg-card border border-destructive rounded-xl p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-lg bg-destructive/20 flex items-center justify-center">
                <Trash className="w-5 h-5 text-destructive" />
              </div>
              <div>
                <h2 className="font-semibold text-foreground">Account Deletion</h2>
                <p className="text-sm text-muted-foreground">Permanently delete your account and all data</p>
              </div>
            </div>

            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This action cannot be undone. All your data, including tasks, projects, notes, and settings will be permanently deleted.
              </p>

              <Button
                variant="destructive"
                onClick={() => setShowDeleteAccountDialog(true)}
                className="gap-2"
              >
                <Trash className="w-4 h-4" />
                Delete Account
              </Button>
            </div>
          </motion.div>
        </TabsContent>
      </Tabs>

      {/* Password Change Confirmation Dialog */}
      <AlertDialog open={showPasswordDialog} onOpenChange={setShowPasswordDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm Password Change</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to change your password? You will need to use your new password to sign in next time.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handlePasswordChangeConfirm}>
              Change Password
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Remove User Confirmation Dialog */}
      <AlertDialog open={!!userToRemove} onOpenChange={(open) => !open && setUserToRemove(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Team Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this team member? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleRemoveCollaboratorConfirm}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Remove User
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delete Account Confirmation Dialog */}
      <AlertDialog open={showDeleteAccountDialog} onOpenChange={setShowDeleteAccountDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Account</AlertDialogTitle>
            <AlertDialogDescription>
              This action cannot be undone. This will permanently delete your account and all associated data.
              Please enter your password to confirm.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="deletePassword">Password</Label>
              <Input
                id="deletePassword"
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password"
              />
            </div>
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => setDeletePassword('')}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDeleteAccount}
              disabled={!deletePassword || deletingAccount}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deletingAccount ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                'Delete Account'
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
