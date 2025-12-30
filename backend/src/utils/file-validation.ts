import { FileTypeResult } from 'file-type';
import { readChunk } from 'read-chunk';
import { logger } from './logger';

/**
 * Validate file content using magic number checking
 * Returns true if file content matches the declared MIME type
 */
export async function validateFileContent(
  filePath: string,
  declaredMimeType: string
): Promise<boolean> {
  try {
    // Read first 4100 bytes (enough to detect most file types)
    const buffer = await readChunk(filePath, { length: 4100 });
    
    // Use file-type to detect actual file type
    const { fileTypeFromBuffer } = await import('file-type');
    const detectedType = await fileTypeFromBuffer(buffer);

    if (!detectedType) {
      // If file-type can't detect it, check if it's a text-based file
      // that might not have magic numbers
      const textBasedTypes = [
        'text/',
        'application/json',
        'application/xml',
        'application/javascript',
        'application/x-sh',
      ];
      
      if (textBasedTypes.some(type => declaredMimeType.startsWith(type))) {
        // For text files, we'll trust the declared type
        return true;
      }
      
      // For other files, if we can't detect type, be cautious
      logger.warn('Could not detect file type from content', {
        filePath,
        declaredMimeType,
      });
      return false;
    }

    // Compare detected MIME type with declared type
    const matches = detectedType.mime === declaredMimeType;
    
    if (!matches) {
      logger.warn('File content does not match declared MIME type', {
        filePath,
        declaredMimeType,
        detectedType: detectedType.mime,
      });
    }

    return matches;
  } catch (error: any) {
    logger.error('Error validating file content', {
      filePath,
      error: error.message,
    });
    // On error, reject the file for safety
    return false;
  }
}

/**
 * Get allowed MIME types for file uploads
 */
export function getAllowedMimeTypes(): string[] {
  const defaultTypes = [
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'application/json',
  ];
  
  const envTypes = process.env.ALLOWED_FILE_TYPES?.split(',') || [];
  return envTypes.length > 0 ? envTypes : defaultTypes;
}

