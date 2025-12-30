import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { FilePreview } from '@/components/FilePreview';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  ArrowLeft,
  Upload,
  Download,
  Trash2,
  File,
  FileImage,
  FileVideo,
  FileAudio,
  FileText,
  Loader2,
  FolderOpen,
  Eye,
  Search,
  FolderPlus,
  MoreVertical,
  MessageSquare,
  Share2,
  History,
  Tag,
  Settings,
  X,
  Plus,
  Clock,
  Users,
  ChevronRight,
  ChevronDown,
  Info,
  Hash,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Badge } from '@/components/ui/badge';

interface ProjectResource {
  id: string;
  project_id: string;
  user_id: string;
  file_name: string;
  file_path: string;
  file_size: number;
  file_type: string;
  created_at: string;
  updated_at?: string;
  description?: string;
  tags?: string[];
  metadata?: any;
  download_count?: number;
  parent_folder_id?: string;
  folder_name?: string;
  user_name?: string;
  version_count?: number;
}

interface ProjectResourceFolder {
  id: string;
  project_id: string;
  name: string;
  parent_folder_id?: string;
  user_id: string;
  created_at: string;
}

interface ProjectResourceVersion {
  id: string;
  resource_id: string;
  version_number: number;
  file_path: string;
  file_size: number;
  change_description?: string;
  created_by: string;
  created_at: string;
  created_by_name?: string;
}

interface ProjectResourceComment {
  id: string;
  resource_id: string;
  user_id: string;
  content: string;
  parent_comment_id?: string;
  created_at: string;
  updated_at: string;
  user_name?: string;
  user_avatar?: string;
  replies?: ProjectResourceComment[];
}

interface ProjectResourcePermission {
  id: string;
  resource_id: string;
  user_id: string;
  permission_type: 'view' | 'download' | 'edit' | 'delete';
  expires_at?: string;
  user_name?: string;
  user_email?: string;
}

interface ProjectResourcesProps {
  projectId: string;
  onBack: () => void;
}

export function ProjectResources({ projectId, onBack }: ProjectResourcesProps) {
  const { projects } = useApp();
  const { user } = useAuth();
  const { toast } = useToast();
  const [resources, setResources] = useState<ProjectResource[]>([]);
  const [folders, setFolders] = useState<ProjectResourceFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [previewResource, setPreviewResource] = useState<ProjectResource | null>(null);
  const [selectedResource, setSelectedResource] = useState<ProjectResource | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentFolder, setCurrentFolder] = useState<string | null>(null);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  
  // Dialog states
  const [showUploadDialog, setShowUploadDialog] = useState(false);
  const [showFolderDialog, setShowFolderDialog] = useState(false);
  const [showVersionsDialog, setShowVersionsDialog] = useState(false);
  const [showPermissionsDialog, setShowPermissionsDialog] = useState(false);
  const [showCommentsDialog, setShowCommentsDialog] = useState(false);
  const [showMetadataDialog, setShowMetadataDialog] = useState(false);
  
  // Data states
  const [versions, setVersions] = useState<ProjectResourceVersion[]>([]);
  const [comments, setComments] = useState<ProjectResourceComment[]>([]);
  const [permissions, setPermissions] = useState<ProjectResourcePermission[]>([]);
  
  // Form states
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderParent, setNewFolderParent] = useState<string | null>(null);
  const [uploadDescription, setUploadDescription] = useState('');
  const [uploadTags, setUploadTags] = useState('');
  const [newComment, setNewComment] = useState('');
  const [replyToComment, setReplyToComment] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState('created_at_desc');

  const project = projects.find(p => p.id === projectId);

  const fetchResources = useCallback(async () => {
    try {
      const data = await api.getProjectResources(projectId, {
        search: searchQuery || undefined,
        folder_id: currentFolder || undefined,
        sort: sortBy,
      });
      setResources(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching resources:', error);
      toast({
        title: "Error",
        description: "Failed to load resources",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }, [projectId, searchQuery, currentFolder, sortBy, toast]);

  const fetchFolders = useCallback(async () => {
    try {
      const data = await api.getProjectResourceFolders(projectId, null);
      setFolders(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching folders:', error);
    }
  }, [projectId]);

  useEffect(() => {
    setLoading(true);
    fetchResources();
    fetchFolders();
  }, [fetchResources, fetchFolders]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (!files || files.length === 0 || !user) return;

    setUploading(true);

    try {
      for (const file of Array.from(files)) {
        const tagsArray = uploadTags ? uploadTags.split(',').map(t => t.trim()) : [];
        await api.uploadProjectResource(projectId, file, {
          folder_id: currentFolder || undefined,
          description: uploadDescription || undefined,
          tags: tagsArray.length > 0 ? tagsArray : undefined,
        });
      }

      toast({
        title: "Success",
        description: `${files.length} file(s) uploaded successfully`,
      });

      setUploadDescription('');
      setUploadTags('');
      setShowUploadDialog(false);
      fetchResources();
    } catch (error: any) {
      console.error('Error uploading file:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to upload file",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handleDownload = async (resource: ProjectResource, versionId?: string) => {
    try {
      await api.downloadProjectResource(resource.id, versionId);
      fetchResources();
    } catch (error: any) {
      console.error('Error downloading file:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to download file",
        variant: "destructive",
      });
    }
  };

  const handleDelete = async (resource: ProjectResource) => {
    if (!user || resource.user_id !== user.id) {
      toast({
        title: "Error",
        description: "You can only delete files you uploaded",
        variant: "destructive",
      });
      return;
    }

    try {
      await api.deleteProjectResource(resource.id);
      toast({
        title: "Success",
        description: "File deleted successfully",
      });
      fetchResources();
    } catch (error: any) {
      console.error('Error deleting file:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete file",
        variant: "destructive",
      });
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;

    try {
      await api.createProjectResourceFolder(projectId, {
        name: newFolderName,
        parent_folder_id: newFolderParent || null,
      });
      toast({
        title: "Success",
        description: "Folder created successfully",
      });
      setNewFolderName('');
      setNewFolderParent(null);
      setShowFolderDialog(false);
      fetchFolders();
    } catch (error: any) {
      console.error('Error creating folder:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create folder",
        variant: "destructive",
      });
    }
  };

  const handleDeleteFolder = async (folderId: string) => {
    try {
      await api.deleteProjectResourceFolder(folderId);
      toast({
        title: "Success",
        description: "Folder deleted successfully",
      });
      if (currentFolder === folderId) {
        setCurrentFolder(null);
      }
      fetchFolders();
      fetchResources();
    } catch (error: any) {
      console.error('Error deleting folder:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to delete folder",
        variant: "destructive",
      });
    }
  };

  const handleLoadVersions = async (resourceId: string) => {
    try {
      const data = await api.getProjectResourceVersions(resourceId);
      setVersions(Array.isArray(data) ? data : []);
      setShowVersionsDialog(true);
    } catch (error: any) {
      console.error('Error loading versions:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to load versions",
        variant: "destructive",
      });
    }
  };

  const handleLoadComments = async (resourceId: string) => {
    try {
      const data = await api.getProjectResourceComments(resourceId);
      setComments(Array.isArray(data) ? data : []);
      setShowCommentsDialog(true);
    } catch (error: any) {
      console.error('Error loading comments:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to load comments",
        variant: "destructive",
      });
    }
  };

  const handleLoadPermissions = async (resourceId: string) => {
    try {
      const data = await api.getProjectResourcePermissions(resourceId);
      setPermissions(Array.isArray(data) ? data : []);
      setShowPermissionsDialog(true);
    } catch (error: any) {
      console.error('Error loading permissions:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to load permissions",
        variant: "destructive",
      });
    }
  };

  const handleAddComment = async () => {
    if (!selectedResource || !newComment.trim()) return;

    try {
      await api.createProjectResourceComment(selectedResource.id, {
        content: newComment,
        parent_comment_id: replyToComment || undefined,
      });
      toast({
        title: "Success",
        description: "Comment added successfully",
      });
      setNewComment('');
      setReplyToComment(null);
      handleLoadComments(selectedResource.id);
    } catch (error: any) {
      console.error('Error adding comment:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to add comment",
        variant: "destructive",
      });
    }
  };

  const handleRestoreVersion = async (versionId: string) => {
    if (!selectedResource) return;

    try {
      await api.restoreProjectResourceVersion(selectedResource.id, versionId);
      toast({
        title: "Success",
        description: "Version restored successfully",
      });
      handleLoadVersions(selectedResource.id);
      fetchResources();
    } catch (error: any) {
      console.error('Error restoring version:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to restore version",
        variant: "destructive",
      });
    }
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) return FileImage;
    if (fileType.startsWith('video/')) return FileVideo;
    if (fileType.startsWith('audio/')) return FileAudio;
    if (fileType.includes('pdf') || fileType.includes('document') || fileType.includes('text')) return FileText;
    return File;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 },
  };

  const renderFolders = () => {
    const rootFolders = folders.filter(f => !f.parent_folder_id);
    
    return (
      <div className="space-y-1 mb-4">
        {rootFolders.map(folder => (
          <div key={folder.id} className="flex items-center gap-2 p-2 hover:bg-secondary/50 rounded cursor-pointer">
            <FolderOpen className="w-4 h-4 text-muted-foreground" />
            <span 
              className="flex-1 text-sm"
              onClick={() => setCurrentFolder(folder.id)}
            >
              {folder.name}
            </span>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" className="h-6 w-6 p-0">
                  <MoreVertical className="w-3 h-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => handleDeleteFolder(folder.id)}>
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ))}
      </div>
    );
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="show"
      className="p-6 space-y-6"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={onBack}>
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Resources</h1>
            <p className="text-muted-foreground">{project?.name}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={() => setShowFolderDialog(true)}>
            <FolderPlus className="w-4 h-4 mr-2" />
            New Folder
          </Button>
          <Button onClick={() => setShowUploadDialog(true)} disabled={uploading}>
            {uploading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Upload className="w-4 h-4 mr-2" />
            )}
            Upload Files
          </Button>
        </div>
      </motion.div>

      {/* Search and Filters */}
      <motion.div variants={itemVariants} className="flex items-center gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={sortBy} onValueChange={setSortBy}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="created_at_desc">Newest First</SelectItem>
            <SelectItem value="created_at_asc">Oldest First</SelectItem>
            <SelectItem value="file_name_asc">Name A-Z</SelectItem>
            <SelectItem value="file_name_desc">Name Z-A</SelectItem>
            <SelectItem value="file_size_desc">Largest First</SelectItem>
            <SelectItem value="download_count_desc">Most Downloaded</SelectItem>
          </SelectContent>
        </Select>
        {currentFolder && (
          <Button variant="outline" onClick={() => setCurrentFolder(null)}>
            <X className="w-4 h-4 mr-2" />
            Clear Folder
          </Button>
        )}
      </motion.div>

      {/* Folders Sidebar */}
      {folders.length > 0 && (
        <motion.div variants={itemVariants}>
          <Card>
            <CardContent className="p-4">
              <h3 className="font-semibold mb-3">Folders</h3>
              {renderFolders()}
            </CardContent>
          </Card>
        </motion.div>
      )}

      {/* Resources Grid */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : resources.length === 0 ? (
        <motion.div variants={itemVariants}>
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FolderOpen className="w-12 h-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">No resources yet</h3>
              <p className="text-muted-foreground mb-4 text-center">
                Upload files, images, and documents to share with your team
              </p>
              <Button onClick={() => setShowUploadDialog(true)}>
                <Upload className="w-4 h-4 mr-2" />
                Upload First File
              </Button>
            </CardContent>
          </Card>
        </motion.div>
      ) : (
        <motion.div
          variants={containerVariants}
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {resources.map((resource) => {
            const FileIcon = getFileIcon(resource.file_type);
            const isOwner = user?.id === resource.user_id;

            return (
              <motion.div key={resource.id} variants={itemVariants}>
                <Card className="group hover:border-primary/50 transition-colors">
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center shrink-0">
                        <FileIcon className="w-5 h-5 text-muted-foreground" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground truncate" title={resource.file_name}>
                          {resource.file_name}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {formatFileSize(resource.file_size)}
                        </p>
                        {resource.description && (
                          <p className="text-xs text-muted-foreground mt-1 truncate">
                            {resource.description}
                          </p>
                        )}
                        {resource.tags && resource.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {resource.tags.slice(0, 3).map((tag, idx) => (
                              <Badge key={idx} variant="secondary" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}
                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                          <span>{new Date(resource.created_at).toLocaleDateString()}</span>
                          {resource.download_count !== undefined && resource.download_count > 0 && (
                            <span className="flex items-center gap-1">
                              <Download className="w-3 h-3" />
                              {resource.download_count}
                            </span>
                          )}
                          {resource.version_count && resource.version_count > 1 && (
                            <span className="flex items-center gap-1">
                              <History className="w-3 h-3" />
                              {resource.version_count}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPreviewResource(resource)}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleDownload(resource)}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Download
                      </Button>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="outline" size="sm">
                            <MoreVertical className="w-4 h-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem onClick={() => {
                            setSelectedResource(resource);
                            handleLoadVersions(resource.id);
                          }}>
                            <History className="w-4 h-4 mr-2" />
                            Versions ({resource.version_count || 1})
                          </DropdownMenuItem>
                          <DropdownMenuItem onClick={() => {
                            setSelectedResource(resource);
                            handleLoadComments(resource.id);
                          }}>
                            <MessageSquare className="w-4 h-4 mr-2" />
                            Comments
                          </DropdownMenuItem>
                          {isOwner && (
                            <>
                              <DropdownMenuItem onClick={() => {
                                setSelectedResource(resource);
                                handleLoadPermissions(resource.id);
                              }}>
                                <Share2 className="w-4 h-4 mr-2" />
                                Sharing
                              </DropdownMenuItem>
                              <DropdownMenuItem onClick={() => {
                                setSelectedResource(resource);
                                setShowMetadataDialog(true);
                              }}>
                                <Settings className="w-4 h-4 mr-2" />
                                Edit Metadata
                              </DropdownMenuItem>
                            </>
                          )}
                          <DropdownMenuSeparator />
                          {isOwner && (
                            <DropdownMenuItem
                              className="text-destructive"
                              onClick={() => handleDelete(resource)}
                            >
                              <Trash2 className="w-4 h-4 mr-2" />
                              Delete
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            );
          })}
        </motion.div>
      )}

      {/* Upload Dialog */}
      <Dialog open={showUploadDialog} onOpenChange={setShowUploadDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Upload Files</DialogTitle>
            <DialogDescription>
              Select files to upload to this project
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Files</Label>
              <Input
                type="file"
                multiple
                onChange={handleUpload}
                disabled={uploading}
              />
            </div>
            <div>
              <Label>Description (optional)</Label>
              <Textarea
                value={uploadDescription}
                onChange={(e) => setUploadDescription(e.target.value)}
                placeholder="Add a description..."
                disabled={uploading}
              />
            </div>
            <div>
              <Label>Tags (optional, comma-separated)</Label>
              <Input
                value={uploadTags}
                onChange={(e) => setUploadTags(e.target.value)}
                placeholder="tag1, tag2, tag3"
                disabled={uploading}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Folder Dialog */}
      <Dialog open={showFolderDialog} onOpenChange={setShowFolderDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Folder</DialogTitle>
            <DialogDescription>
              Create a new folder to organize your files
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Folder Name</Label>
              <Input
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Enter folder name"
              />
            </div>
            <div>
              <Label>Parent Folder (optional)</Label>
              <Select value={newFolderParent || ''} onValueChange={(v) => setNewFolderParent(v || null)}>
                <SelectTrigger>
                  <SelectValue placeholder="None (root)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">None (root)</SelectItem>
                  {folders.map(folder => (
                    <SelectItem key={folder.id} value={folder.id}>{folder.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowFolderDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateFolder} disabled={!newFolderName.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Versions Dialog */}
      <Dialog open={showVersionsDialog} onOpenChange={setShowVersionsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>File Versions</DialogTitle>
            <DialogDescription>
              View and manage versions of {selectedResource?.file_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-[400px] overflow-auto">
            {versions.map(version => (
              <Card key={version.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">Version {version.version_number}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(version.created_at).toLocaleString()}
                      </p>
                      {version.change_description && (
                        <p className="text-sm text-muted-foreground mt-1">
                          {version.change_description}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {formatFileSize(version.file_size)}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => selectedResource && handleDownload(selectedResource, version.id)}
                      >
                        <Download className="w-4 h-4" />
                      </Button>
                      {version.version_number !== versions[0]?.version_number && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestoreVersion(version.id)}
                        >
                          Restore
                        </Button>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </DialogContent>
      </Dialog>

      {/* Comments Dialog */}
      <Dialog open={showCommentsDialog} onOpenChange={setShowCommentsDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Comments</DialogTitle>
            <DialogDescription>
              Comments on {selectedResource?.file_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 max-h-[400px] overflow-auto">
            {comments.map(comment => (
              <Card key={comment.id}>
                <CardContent className="p-4">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-medium">{comment.user_name || 'Unknown'}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(comment.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-sm">{comment.content}</p>
                      {comment.replies && comment.replies.length > 0 && (
                        <div className="mt-2 ml-4 space-y-2 border-l-2 pl-4">
                          {comment.replies.map(reply => (
                            <div key={reply.id}>
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-medium text-sm">{reply.user_name || 'Unknown'}</span>
                                <span className="text-xs text-muted-foreground">
                                  {new Date(reply.created_at).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-sm">{reply.content}</p>
                            </div>
                          ))}
                        </div>
                      )}
                      <Button
                        variant="ghost"
                        size="sm"
                        className="mt-2"
                        onClick={() => setReplyToComment(comment.id)}
                      >
                        Reply
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
            <div className="space-y-2">
              <Textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder={replyToComment ? "Write a reply..." : "Add a comment..."}
              />
              <Button onClick={handleAddComment} disabled={!newComment.trim()}>
                {replyToComment ? 'Reply' : 'Comment'}
              </Button>
              {replyToComment && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setReplyToComment(null)}
                >
                  Cancel Reply
                </Button>
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Permissions Dialog */}
      <Dialog open={showPermissionsDialog} onOpenChange={setShowPermissionsDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Sharing Permissions</DialogTitle>
            <DialogDescription>
              Manage who can access {selectedResource?.file_name}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 max-h-[400px] overflow-auto">
            {permissions.map(permission => (
              <Card key={permission.id}>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{permission.user_name || permission.user_email}</p>
                      <p className="text-sm text-muted-foreground capitalize">
                        {permission.permission_type}
                      </p>
                      {permission.expires_at && (
                        <p className="text-xs text-muted-foreground">
                          Expires: {new Date(permission.expires_at).toLocaleString()}
                        </p>
                      )}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        if (selectedResource) {
                          await api.deleteProjectResourcePermission(selectedResource.id, permission.id);
                          handleLoadPermissions(selectedResource.id);
                        }
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
            <Button className="w-full" variant="outline">
              <Plus className="w-4 h-4 mr-2" />
              Add Permission
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Metadata Dialog */}
      <Dialog open={showMetadataDialog} onOpenChange={setShowMetadataDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Metadata</DialogTitle>
            <DialogDescription>
              Edit metadata for {selectedResource?.file_name}
            </DialogDescription>
          </DialogHeader>
          {selectedResource && (
            <div className="space-y-4">
              <div>
                <Label>Description</Label>
                <Textarea
                  defaultValue={selectedResource.description || ''}
                  placeholder="Add a description..."
                  id="metadata-description"
                />
              </div>
              <div>
                <Label>Tags (comma-separated)</Label>
                <Input
                  defaultValue={selectedResource.tags?.join(', ') || ''}
                  placeholder="tag1, tag2, tag3"
                  id="metadata-tags"
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowMetadataDialog(false)}>
              Cancel
            </Button>
            <Button onClick={async () => {
              if (selectedResource) {
                const descriptionEl = document.getElementById('metadata-description') as HTMLTextAreaElement;
                const tagsEl = document.getElementById('metadata-tags') as HTMLInputElement;
                const tags = tagsEl.value ? tagsEl.value.split(',').map(t => t.trim()) : [];
                
                await api.updateProjectResource(selectedResource.id, {
                  description: descriptionEl.value || undefined,
                  tags: tags.length > 0 ? tags : undefined,
                });
                
                toast({
                  title: "Success",
                  description: "Metadata updated successfully",
                });
                setShowMetadataDialog(false);
                fetchResources();
              }
            }}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* File Preview Dialog */}
      <FilePreview
        open={!!previewResource}
        onOpenChange={(open) => !open && setPreviewResource(null)}
        fileName={previewResource?.file_name || ''}
        filePath={previewResource?.file_path || ''}
        fileType={previewResource?.file_type || ''}
      />
    </motion.div>
  );
}
