import { Pool, PoolConfig } from 'pg';
import { env } from './env';

const config: PoolConfig = {
  host: env.DB_HOST,
  port: env.DB_PORT,
  database: env.DB_NAME,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
  // Note: statement_timeout and query_timeout are set per-connection
  // We'll set them in a wrapper function
};

// If DATABASE_URL is provided, use it instead
if (env.DATABASE_URL) {
  const dbUrl = new URL(env.DATABASE_URL);
  config.host = dbUrl.hostname;
  config.port = parseInt(dbUrl.port || '5432');
  config.database = dbUrl.pathname.slice(1);
  config.user = dbUrl.username;
  config.password = dbUrl.password;
}

export const pool = new Pool(config);

import { logger } from '../utils/logger';

pool.on('error', (err: any) => {
  logger.error('Unexpected error on idle database client', { 
    error: err.message,
    code: err.code,
    stack: err.stack 
  });
  // Don't exit immediately in production - let the application handle errors gracefully
  // Process exit should be handled by the main application with proper cleanup
  if (process.env.NODE_ENV !== 'production') {
    logger.warn('Exiting due to database error in non-production environment');
    process.exit(-1);
  }
});

// Test connection with retry logic
let connectionRetries = 0;
const maxRetries = 5;
const retryDelay = 2000; // 2 seconds

async function testConnection(): Promise<void> {
  try {
    const result = await pool.query('SELECT NOW() as current_time, version() as pg_version');
    logger.info('Database connected successfully', {
      serverTime: result.rows[0].current_time,
      pgVersion: result.rows[0].pg_version.split(' ')[0] + ' ' + result.rows[0].pg_version.split(' ')[1],
    });
    connectionRetries = 0;
  } catch (err: any) {
    connectionRetries++;
    logger.error('Database connection error', {
      error: err.message,
      code: err.code,
      attempt: connectionRetries,
      maxRetries,
    });

    if (connectionRetries < maxRetries) {
      logger.info(`Retrying database connection in ${retryDelay}ms...`);
      setTimeout(() => {
        testConnection();
      }, retryDelay);
    } else {
      logger.error('Failed to connect to database after maximum retries', {
        maxRetries,
      });
      // In production, let the application decide whether to exit
      // Health check endpoint will indicate degraded status
      if (process.env.NODE_ENV !== 'production') {
        process.exit(1);
      }
    }
  }
}

// Start connection test
testConnection();

// Query timeout in milliseconds (30 seconds default)
const QUERY_TIMEOUT_MS = 30000;

/**
 * Execute a query with timeout
 * Sets statement_timeout on the connection before executing the query
 */
export const queryWithTimeout = async <T = any>(
  text: string,
  params?: any[],
  timeoutMs: number = QUERY_TIMEOUT_MS
): Promise<T> => {
  const client = await pool.connect();
  try {
    // Set statement timeout for this connection
    await client.query(`SET statement_timeout = ${timeoutMs}`);
    const result = await client.query(text, params);
    return result as T;
  } finally {
    client.release();
  }
};

export default pool;

