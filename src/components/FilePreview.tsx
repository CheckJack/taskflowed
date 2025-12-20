import { useState, useEffect } from 'react';
import { supabase } from '@/integrations/supabase/client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, Download, X, FileText, File } from 'lucide-react';

interface FilePreviewProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fileName: string;
  filePath: string;
  fileType: string;
  bucketName?: string;
}

export function FilePreview({
  open,
  onOpenChange,
  fileName,
  filePath,
  fileType,
  bucketName = 'project-resources',
}: FilePreviewProps) {
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && filePath) {
      loadPreview();
    }
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [open, filePath]);

  const loadPreview = async () => {
    setLoading(true);
    setError(null);

    try {
      const { data: publicUrl } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);

      if (publicUrl) {
        setPreviewUrl(publicUrl.publicUrl);
      }
    } catch (err) {
      console.error('Error loading preview:', err);
      setError('Failed to load preview');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      const { data, error } = await supabase.storage.from(bucketName).download(filePath);
      if (error) throw error;

      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error downloading file:', err);
    }
  };

  const isImage = fileType.startsWith('image/');
  const isPDF = fileType === 'application/pdf';
  const isVideo = fileType.startsWith('video/');
  const isAudio = fileType.startsWith('audio/');

  const renderPreview = () => {
    if (loading) {
      return (
        <div className="flex items-center justify-center h-[60vh]">
          <Loader2 className="w-8 h-8 animate-spin" />
        </div>
      );
    }

    if (error || !previewUrl) {
      return (
        <div className="flex flex-col items-center justify-center h-[60vh] text-muted-foreground">
          <File className="w-16 h-16 mb-4" />
          <p>{error || 'Preview not available'}</p>
        </div>
      );
    }

    if (isImage) {
      return (
        <div className="flex items-center justify-center h-[60vh] bg-secondary/30 rounded-lg overflow-hidden">
          <img
            src={previewUrl}
            alt={fileName}
            className="max-w-full max-h-full object-contain"
            onError={() => setError('Failed to load image')}
          />
        </div>
      );
    }

    if (isPDF) {
      return (
        <iframe
          src={previewUrl}
          className="w-full h-[60vh] rounded-lg border border-border"
          title={fileName}
        />
      );
    }

    if (isVideo) {
      return (
        <video
          src={previewUrl}
          controls
          className="w-full max-h-[60vh] rounded-lg bg-black"
        >
          Your browser does not support the video tag.
        </video>
      );
    }

    if (isAudio) {
      return (
        <div className="flex flex-col items-center justify-center h-[200px] bg-secondary/30 rounded-lg">
          <FileText className="w-12 h-12 mb-4 text-muted-foreground" />
          <p className="text-sm text-muted-foreground mb-4">{fileName}</p>
          <audio src={previewUrl} controls className="w-full max-w-md">
            Your browser does not support the audio element.
          </audio>
        </div>
      );
    }

    // Fallback for other file types
    return (
      <div className="flex flex-col items-center justify-center h-[40vh] text-muted-foreground">
        <File className="w-16 h-16 mb-4" />
        <p className="text-lg font-medium">{fileName}</p>
        <p className="text-sm mt-2">Preview not available for this file type</p>
        <p className="text-xs text-muted-foreground mt-1">{fileType}</p>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <DialogTitle className="truncate pr-4">{fileName}</DialogTitle>
            <Button variant="outline" size="sm" onClick={handleDownload}>
              <Download className="w-4 h-4 mr-2" />
              Download
            </Button>
          </div>
        </DialogHeader>
        <div className="overflow-auto">{renderPreview()}</div>
      </DialogContent>
    </Dialog>
  );
}
