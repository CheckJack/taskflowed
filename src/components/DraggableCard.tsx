import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { GripVertical, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DraggableCardProps {
  title: string;
  description?: string;
  children: React.ReactNode;
  defaultPosition?: { x: number; y: number };
  defaultSize?: { width: number; height: number };
  onClose?: () => void;
  onPositionChange?: (position: { x: number; y: number }) => void;
  onSizeChange?: (size: { width: number; height: number }) => void;
  className?: string;
}

export function DraggableCard({
  title,
  description,
  children,
  defaultPosition = { x: 100, y: 100 },
  defaultSize = { width: 600, height: 500 },
  onClose,
  onPositionChange,
  onSizeChange,
  className,
}: DraggableCardProps) {
  const [position, setPosition] = useState(defaultPosition);
  const [size, setSize] = useState(defaultSize);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState<'horizontal' | 'vertical' | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0 });
  const cardRef = useRef<HTMLDivElement>(null);
  const positionRef = useRef(position);
  const sizeRef = useRef(size);
  
  // Keep refs in sync with state
  useEffect(() => {
    positionRef.current = position;
  }, [position]);

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (cardRef.current) {
      const rect = cardRef.current.getBoundingClientRect();
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
      setIsDragging(true);
    }
  };

  const handleResizeStart = (e: React.MouseEvent, direction: 'horizontal' | 'vertical') => {
    e.preventDefault();
    e.stopPropagation();
    if (cardRef.current) {
      setIsResizing(direction);
      setResizeStart({
        x: e.clientX,
        y: e.clientY,
        width: size.width,
        height: size.height,
      });
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newPosition = {
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y,
        };
        positionRef.current = newPosition;
        setPosition(newPosition);
      } else if (isResizing) {
        const deltaX = e.clientX - resizeStart.x;
        const deltaY = e.clientY - resizeStart.y;
        let newSize = { ...sizeRef.current };
        
        if (isResizing === 'horizontal') {
          // Minimum width to fit toolbar and content properly
          newSize.width = Math.max(500, Math.min(1200, resizeStart.width + deltaX));
        } else if (isResizing === 'vertical') {
          // Minimum height to fit header, toolbar, content, and footer with button
          newSize.height = Math.max(450, Math.min(800, resizeStart.height + deltaY));
        }
        
        sizeRef.current = newSize;
        setSize(newSize);
      }
    };

    const handleMouseUp = () => {
      if (isDragging && onPositionChange) {
        onPositionChange(positionRef.current);
      }
      if (isResizing && onSizeChange) {
        onSizeChange(sizeRef.current);
      }
      setIsDragging(false);
      setIsResizing(null);
    };

    if (isDragging || isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, isResizing, dragOffset, resizeStart, onPositionChange, onSizeChange]);

  return (
    <Card
      ref={cardRef}
      className={cn(
        'fixed z-50 shadow-2xl select-none',
        isDragging && 'cursor-grabbing',
        isResizing && 'cursor-nwse-resize',
        className
      )}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        width: `${size.width}px`,
        height: `${size.height}px`,
        transform: isDragging ? 'scale(1.02)' : 'scale(1)',
        transition: (isDragging || isResizing) ? 'none' : 'transform 0.2s',
        maxWidth: '90vw',
        maxHeight: '90vh',
      }}
    >
      <CardHeader
        className="cursor-grab active:cursor-grabbing pb-3"
        onMouseDown={handleMouseDown}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-1">
            <GripVertical className="w-4 h-4 text-muted-foreground" />
            <div className="flex-1">
              <CardTitle className="text-lg">{title}</CardTitle>
              {description && (
                <CardDescription className="mt-1">{description}</CardDescription>
              )}
            </div>
          </div>
          {onClose && (
            <Button
              variant="ghost"
              size="icon"
              className="h-6 w-6"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
            >
              <X className="w-4 h-4" />
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="h-[calc(100%-80px)] overflow-hidden p-3 flex flex-col min-h-0">
        <div className="h-full w-full min-h-0 flex flex-col">
          {children}
        </div>
      </CardContent>
      
      {/* Horizontal resize handle (right edge) */}
      <div
        className="absolute top-0 right-0 w-1 h-full cursor-ew-resize hover:bg-primary/50 transition-colors group"
        onMouseDown={(e) => handleResizeStart(e, 'horizontal')}
      >
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2 h-12 bg-border group-hover:bg-primary rounded-l opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
      
      {/* Vertical resize handle (bottom edge) */}
      <div
        className="absolute bottom-0 left-0 w-full h-1 cursor-ns-resize hover:bg-primary/50 transition-colors group"
        onMouseDown={(e) => handleResizeStart(e, 'vertical')}
      >
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 h-2 w-12 bg-border group-hover:bg-primary rounded-t opacity-0 group-hover:opacity-100 transition-opacity" />
      </div>
    </Card>
  );
}

