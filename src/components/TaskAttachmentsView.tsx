import { useState, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { api } from '@/lib/api';
import { TaskAttachment } from '@/lib/types';
import { Button } from '@/components/ui/button';
import { Paperclip, Download, Trash2, File } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

interface TaskAttachmentsViewProps {
  taskId: string;
}

export function TaskAttachmentsView({ taskId }: TaskAttachmentsViewProps) {
  const { currentUser } = useApp();
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useState<HTMLInputElement | null>(null)[0];

  useEffect(() => {
    loadAttachments();
  }, [taskId]);

  const loadAttachments = async () => {
    try {
      const data = await api.getTaskAttachments(taskId);
      setAttachments(data);
    } catch (error) {
      console.error('Failed to load attachments:', error);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      const attachment = await api.uploadTaskAttachment(taskId, file);
      setAttachments(prev => [...prev, attachment]);
    } catch (error: any) {
      alert(error.message || 'Failed to upload file');
    } finally {
      setUploading(false);
      if (e.target) {
        e.target.value = '';
      }
    }
  };

  const handleDownload = async (attachmentId: string) => {
    try {
      await api.downloadTaskAttachment(attachmentId);
    } catch (error: any) {
      alert(error.message || 'Failed to download file');
    }
  };

  const handleDelete = async (attachmentId: string) => {
    if (!confirm('Are you sure you want to delete this attachment?')) return;

    try {
      await api.deleteTaskAttachment(attachmentId);
      setAttachments(prev => prev.filter(a => a.id !== attachmentId));
    } catch (error: any) {
      alert(error.message || 'Failed to delete attachment');
    }
  };

  const getFileIcon = (fileType: string) => {
    if (fileType.startsWith('image/')) return '🖼️';
    if (fileType.includes('pdf')) return '📄';
    if (fileType.includes('word') || fileType.includes('document')) return '📝';
    if (fileType.includes('excel') || fileType.includes('spreadsheet')) return '📊';
    return '📎';
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Paperclip className="w-5 h-5" />
          <h3 className="text-lg font-semibold">Attachments</h3>
          <span className="text-sm text-muted-foreground">({attachments.length})</span>
        </div>
        <input
          type="file"
          ref={(el) => {
            if (el) (fileInputRef as any) = el;
          }}
          onChange={handleFileSelect}
          className="hidden"
          id="file-upload"
        />
        <Button
          size="sm"
          onClick={() => (fileInputRef as any)?.click()}
          disabled={uploading}
        >
          <Paperclip className="w-4 h-4 mr-2" />
          {uploading ? 'Uploading...' : 'Upload'}
        </Button>
      </div>

      {/* Attachments list */}
      <div className="space-y-2">
        {attachments.map(attachment => (
          <div
            key={attachment.id}
            className="flex items-center gap-3 p-3 bg-secondary rounded-lg hover:bg-secondary/80 transition-colors"
          >
            <div className="text-2xl">{getFileIcon(attachment.fileType)}</div>
            <div className="flex-1 min-w-0">
              <div className="font-medium truncate">{attachment.originalFileName}</div>
              <div className="text-xs text-muted-foreground">
                {formatFileSize(attachment.fileSize)} • {formatDistanceToNow(new Date(attachment.uploadedAt), { addSuffix: true })}
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => handleDownload(attachment.id)}
              >
                <Download className="w-4 h-4" />
              </Button>
              {currentUser?.id === attachment.userId && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => handleDelete(attachment.id)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>
          </div>
        ))}
      </div>

      {attachments.length === 0 && (
        <p className="text-sm text-muted-foreground text-center py-4">
          No attachments yet
        </p>
      )}
    </div>
  );
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

