/**
 * Credential encryption/decryption utilities using Web Crypto API
 */

// Generate a random encryption key (stored in memory only, not persisted)
let encryptionKey: CryptoKey | null = null;

/**
 * Initialize encryption key (derived from user's password or session)
 * In a production environment, this should be derived from user's master password
 */
export async function initializeEncryptionKey(): Promise<CryptoKey> {
  if (encryptionKey) {
    return encryptionKey;
  }

  // For now, generate a random key. In production, derive from user's master password
  encryptionKey = await crypto.subtle.generateKey(
    {
      name: 'AES-GCM',
      length: 256,
    },
    true,
    ['encrypt', 'decrypt']
  );

  return encryptionKey;
}

/**
 * Encrypt a password using AES-GCM
 */
export async function encryptPassword(password: string): Promise<{ encrypted: string; iv: string }> {
  const key = await initializeEncryptionKey();
  
  const encoder = new TextEncoder();
  const data = encoder.encode(password);
  
  const iv = crypto.getRandomValues(new Uint8Array(12)); // 96-bit IV for AES-GCM
  
  const encrypted = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv,
    },
    key,
    data
  );
  
  // Convert to base64 for storage
  const encryptedBase64 = btoa(String.fromCharCode(...new Uint8Array(encrypted)));
  const ivBase64 = btoa(String.fromCharCode(...iv));
  
  return {
    encrypted: encryptedBase64,
    iv: ivBase64,
  };
}

/**
 * Decrypt a password using AES-GCM
 */
export async function decryptPassword(encryptedData: string, iv: string): Promise<string> {
  const key = await initializeEncryptionKey();
  
  // Convert from base64
  const encryptedBytes = Uint8Array.from(atob(encryptedData), c => c.charCodeAt(0));
  const ivBytes = Uint8Array.from(atob(iv), c => c.charCodeAt(0));
  
  const decrypted = await crypto.subtle.decrypt(
    {
      name: 'AES-GCM',
      iv: ivBytes,
    },
    key,
    encryptedBytes
  );
  
  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Password generator options
 */
export interface PasswordGeneratorOptions {
  length?: number;
  includeUppercase?: boolean;
  includeLowercase?: boolean;
  includeNumbers?: boolean;
  includeSymbols?: boolean;
  excludeSimilar?: boolean;
}

/**
 * Generate a secure random password
 */
export function generatePassword(options: PasswordGeneratorOptions = {}): string {
  const {
    length = 16,
    includeUppercase = true,
    includeLowercase = true,
    includeNumbers = true,
    includeSymbols = true,
    excludeSimilar = true,
  } = options;

  let charset = '';
  
  if (includeLowercase) {
    charset += excludeSimilar ? 'abcdefghijkmnopqrstuvwxyz' : 'abcdefghijklmnopqrstuvwxyz';
  }
  if (includeUppercase) {
    charset += excludeSimilar ? 'ABCDEFGHJKLMNPQRSTUVWXYZ' : 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  }
  if (includeNumbers) {
    charset += excludeSimilar ? '23456789' : '0123456789';
  }
  if (includeSymbols) {
    charset += '!@#$%^&*()_+-=[]{}|;:,.<>?';
  }

  if (charset.length === 0) {
    throw new Error('At least one character type must be included');
  }

  let password = '';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);

  for (let i = 0; i < length; i++) {
    password += charset[array[i] % charset.length];
  }

  return password;
}

/**
 * Export credentials to JSON format
 */
export function exportCredentials(credentials: any[]): string {
  const exportData = {
    version: '1.0',
    exportDate: new Date().toISOString(),
    credentials: credentials.map(cred => ({
      name: cred.name,
      username: cred.username,
      password: cred.password,
      url: cred.url,
      notes: cred.notes,
      category: cred.category,
      expiresAt: cred.expires_at,
    })),
  };

  return JSON.stringify(exportData, null, 2);
}

/**
 * Import credentials from JSON format
 */
export function importCredentials(jsonString: string): any[] {
  try {
    const data = JSON.parse(jsonString);
    
    if (!data.credentials || !Array.isArray(data.credentials)) {
      throw new Error('Invalid import format');
    }

    return data.credentials.map((cred: any) => ({
      name: cred.name || '',
      username: cred.username || null,
      password: cred.password || null,
      url: cred.url || null,
      notes: cred.notes || null,
      category: cred.category || 'general',
      expires_at: cred.expiresAt || null,
    }));
  } catch (error) {
    throw new Error('Failed to parse import file: ' + (error instanceof Error ? error.message : 'Unknown error'));
  }
}

/**
 * Calculate password strength score (0-100)
 */
export function calculatePasswordStrength(password: string): number {
  let score = 0;
  
  if (password.length >= 8) score += 25;
  if (password.length >= 12) score += 10;
  if (password.length >= 16) score += 10;
  
  if (/[a-z]/.test(password)) score += 10;
  if (/[A-Z]/.test(password)) score += 10;
  if (/[0-9]/.test(password)) score += 10;
  if (/[^a-zA-Z0-9]/.test(password)) score += 15;
  
  // Check for common patterns (reduce score)
  const commonPatterns = [
    /12345/,
    /password/i,
    /qwerty/i,
    /abc123/i,
  ];
  
  if (commonPatterns.some(pattern => pattern.test(password))) {
    score = Math.max(0, score - 30);
  }
  
  return Math.min(100, score);
}

