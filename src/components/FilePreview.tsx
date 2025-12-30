import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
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
  const [textContent, setTextContent] = useState<string>('');
  const [textLoading, setTextLoading] = useState(false);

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

  useEffect(() => {
    const isText = fileType.startsWith('text/') || fileType === 'application/json';
    const isCode = fileType.includes('javascript') || fileType.includes('typescript') || 
                   fileType.includes('xml') || fileType.includes('html') || 
                   fileType.includes('css') || fileType.includes('json');
    const isCSV = fileType === 'text/csv' || fileName.endsWith('.csv');

    if ((isText || isCode || isCSV) && previewUrl && open) {
      setTextLoading(true);
      fetch(previewUrl)
        .then(res => res.text())
        .then(text => {
          setTextContent(text);
          setTextLoading(false);
        })
        .catch(() => {
          setTextLoading(false);
        });
    }
  }, [previewUrl, fileType, fileName, open]);

  const loadPreview = async () => {
    setLoading(true);
    setError(null);

    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const token = localStorage.getItem('auth_token');
      
      // Construct preview URL from file_path
      // If file_path is already a full URL, use it; otherwise construct from API
      let previewUrlStr: string;
      if (filePath.startsWith('http')) {
        previewUrlStr = filePath;
      } else {
        // Remove /api if present and construct URL
        const baseUrl = API_URL.replace('/api', '');
        previewUrlStr = `${baseUrl}${filePath}`;
      }

      setPreviewUrl(previewUrlStr);
    } catch (err) {
      console.error('Error loading preview:', err);
      setError('Failed to load preview');
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async () => {
    try {
      const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';
      const token = localStorage.getItem('auth_token');
      
      // Construct download URL from file_path
      let downloadUrl: string;
      if (filePath.startsWith('http')) {
        downloadUrl = filePath;
      } else {
        const baseUrl = API_URL.replace('/api', '');
        downloadUrl = `${baseUrl}${filePath}`;
      }

      const response = await fetch(downloadUrl, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });

      if (!response.ok) throw new Error('Failed to download file');

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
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
  const isText = fileType.startsWith('text/') || fileType === 'application/json';
  const isCode = fileType.includes('javascript') || fileType.includes('typescript') || 
                 fileType.includes('xml') || fileType.includes('html') || 
                 fileType.includes('css') || fileType.includes('json');
  const isOfficeDoc = fileType.includes('wordprocessingml') || 
                     fileType.includes('spreadsheetml') || 
                     fileType.includes('presentationml') ||
                     fileType === 'application/msword' ||
                     fileType === 'application/vnd.ms-excel' ||
                     fileType === 'application/vnd.ms-powerpoint';
  const isCSV = fileType === 'text/csv' || fileName.endsWith('.csv');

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

    if (isText || isCode || isCSV) {
      if (textLoading) {
        return (
          <div className="flex items-center justify-center h-[60vh]">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
        );
      }

      return (
        <div className="h-[60vh] overflow-auto">
          <pre className="p-4 bg-secondary/30 rounded-lg text-sm font-mono whitespace-pre-wrap break-words">
            <code>{textContent}</code>
          </pre>
        </div>
      );
    }

    if (isOfficeDoc) {
      // Use Office Online viewer or Google Docs viewer as fallback
      const googleDocsViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(previewUrl)}&embedded=true`;
      return (
        <iframe
          src={googleDocsViewerUrl}
          className="w-full h-[60vh] rounded-lg border border-border"
          title={fileName}
        />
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
          <DialogDescription>File preview</DialogDescription>
        </DialogHeader>
        <div className="overflow-auto">{renderPreview()}</div>
      </DialogContent>
    </Dialog>
  );
}
