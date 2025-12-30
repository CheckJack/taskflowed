import dotenv from 'dotenv';

dotenv.config();

// Logger is imported after dotenv.config() to avoid circular dependency
// We use console.warn here during initialization since logger depends on env

interface EnvConfig {
  // Server
  PORT: number;
  NODE_ENV: 'development' | 'production' | 'test';
  
  // Database
  DATABASE_URL?: string;
  DB_HOST: string;
  DB_PORT: number;
  DB_NAME: string;
  DB_USER: string;
  DB_PASSWORD: string;
  
  // JWT
  JWT_SECRET: string;
  JWT_EXPIRES_IN: string;
  JWT_REFRESH_SECRET?: string;
  JWT_REFRESH_EXPIRES_IN?: string;
  
  // CORS
  CORS_ORIGIN: string;
  
  // File Upload
  UPLOAD_DIR: string;
  MAX_FILE_SIZE: number;
  ALLOWED_FILE_TYPES: string;
}

/**
 * Validate and return environment variables
 */
export function validateEnv(): EnvConfig {
  const NODE_ENV = (process.env.NODE_ENV || 'development') as 'development' | 'production' | 'test';
  const isProduction = NODE_ENV === 'production';

  // Required in all environments
  const requiredVars: string[] = [];
  
  // Required in production
  if (isProduction) {
    requiredVars.push(
      'JWT_SECRET',
      'JWT_REFRESH_SECRET',
      'DB_PASSWORD'
    );
  }

  // Check required variables
  for (const varName of requiredVars) {
    if (!process.env[varName]) {
      throw new Error(
        `Missing required environment variable: ${varName}\n` +
        `Please set ${varName} in your .env file or environment.`
      );
    }
  }

  // Validate JWT secrets
  const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
  if (isProduction) {
    if (JWT_SECRET === 'your-secret-key' || JWT_SECRET.length < 32) {
      throw new Error(
        'JWT_SECRET must be at least 32 characters long in production.\n' +
        'Generate a strong secret using: openssl rand -base64 32'
      );
    }
  } else {
    if (JWT_SECRET === 'your-secret-key' || JWT_SECRET.length < 32) {
      // Use console.warn during initialization to avoid circular dependency
      if (process.env.NODE_ENV !== 'production') {
        console.warn(
          '⚠️  WARNING: Using weak JWT_SECRET. This is acceptable for development, but ' +
          'you must use a strong secret (32+ characters) in production.'
        );
      }
    }
  }

  const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;
  if (isProduction && JWT_REFRESH_SECRET && JWT_REFRESH_SECRET.length < 32) {
    throw new Error(
      'JWT_REFRESH_SECRET must be at least 32 characters long in production.'
    );
  }

  // Validate DATABASE_URL if provided
  if (process.env.DATABASE_URL) {
    try {
      new URL(process.env.DATABASE_URL);
    } catch (error) {
      throw new Error('Invalid DATABASE_URL format. Must be a valid PostgreSQL connection string.');
    }
  }

  // Validate CORS_ORIGIN
  const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:8080';
  if (isProduction && CORS_ORIGIN === 'http://localhost:8080') {
    // Use console.warn during initialization to avoid circular dependency
    console.warn(
      '⚠️  WARNING: CORS_ORIGIN is set to localhost. Update this to your production frontend URL.'
    );
  }

  // Parse numeric values
  const PORT = parseInt(process.env.PORT || '3000', 10);
  if (isNaN(PORT) || PORT < 1 || PORT > 65535) {
    throw new Error('PORT must be a valid port number (1-65535)');
  }

  const DB_PORT = parseInt(process.env.DB_PORT || '5432', 10);
  if (isNaN(DB_PORT) || DB_PORT < 1 || DB_PORT > 65535) {
    throw new Error('DB_PORT must be a valid port number (1-65535)');
  }

  const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE || '10485760', 10);
  if (isNaN(MAX_FILE_SIZE) || MAX_FILE_SIZE < 0) {
    throw new Error('MAX_FILE_SIZE must be a valid positive number');
  }

  return {
    PORT,
    NODE_ENV,
    DATABASE_URL: process.env.DATABASE_URL,
    DB_HOST: process.env.DB_HOST || 'localhost',
    DB_PORT,
    DB_NAME: process.env.DB_NAME || 'taskflow',
    DB_USER: process.env.DB_USER || 'postgres',
    DB_PASSWORD: process.env.DB_PASSWORD || (isProduction ? '' : 'password'),
    JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    JWT_REFRESH_SECRET,
    JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
    CORS_ORIGIN,
    UPLOAD_DIR: process.env.UPLOAD_DIR || './uploads',
    MAX_FILE_SIZE,
    ALLOWED_FILE_TYPES: process.env.ALLOWED_FILE_TYPES || 'image/jpeg,image/png,application/pdf',
  };
}

// Validate and export config
export const env = validateEnv();

