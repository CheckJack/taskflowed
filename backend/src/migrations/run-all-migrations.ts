import { readFile } from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

interface Migration {
  name: string;
  path: string;
  order: number;
}

const migrations: Migration[] = [
  { name: 'create-complete-schema', path: 'create-complete-schema.sql', order: 1 },
  { name: 'create-users-table', path: 'create-users-table.sql', order: 2 },
  { name: 'add-task-enhancements', path: 'add-task-enhancements.sql', order: 3 },
  { name: 'add-user-preferences', path: 'add-user-preferences.sql', order: 4 },
  { name: 'add-notes-enhancements', path: 'add-notes-enhancements.sql', order: 5 },
  { name: 'add-advanced-note-features', path: 'add-advanced-note-features.sql', order: 6 },
  { name: 'add-project-resources-enhancements', path: 'add-project-resources-enhancements.sql', order: 7 },
  { name: 'add-chat-enhancements', path: 'add-chat-enhancements.sql', order: 8 },
  { name: 'add-performance-indexes', path: 'add-performance-indexes.sql', order: 9 },
];

// Create migration tracking table
async function ensureMigrationTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
      execution_time_ms INTEGER
    )
  `);
}

async function isMigrationExecuted(name: string): Promise<boolean> {
  const result = await pool.query(
    'SELECT 1 FROM public.migrations WHERE name = $1',
    [name]
  );
  return result.rows.length > 0;
}

async function markMigrationExecuted(name: string, executionTime: number) {
  await pool.query(
    'INSERT INTO public.migrations (name, execution_time_ms) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
    [name, executionTime]
  );
}

async function runAllMigrations() {
  try {
    logger.info('Starting database migrations...');
    await ensureMigrationTable();

    const executedMigrations: string[] = [];
    const skippedMigrations: string[] = [];

    for (const migration of migrations) {
      if (await isMigrationExecuted(migration.name)) {
        logger.info(`Skipping migration: ${migration.name} (already executed)`);
        skippedMigrations.push(migration.name);
        continue;
      }

      logger.info(`Running migration: ${migration.name}...`);
      const startTime = Date.now();
      
      try {
        const migrationPath = path.join(__dirname, migration.path);
        const sql = await readFile(migrationPath, 'utf-8');
        
        await pool.query(sql);
        
        const executionTime = Date.now() - startTime;
        await markMigrationExecuted(migration.name, executionTime);
        
        logger.info(`Migration ${migration.name} completed in ${executionTime}ms`);
        executedMigrations.push(migration.name);
      } catch (error: any) {
        // Handle "already exists" errors gracefully for development
        if (error.code === '42P07' || error.message?.includes('already exists')) {
          logger.warn(`Migration ${migration.name} - some objects already exist, marking as executed`);
          await markMigrationExecuted(migration.name, Date.now() - startTime);
          executedMigrations.push(migration.name);
        } else {
          logger.error(`Migration ${migration.name} failed`, { 
            error: error.message, 
            stack: error.stack,
            code: error.code 
          });
          throw error;
        }
      }
    }

    logger.info('All migrations completed successfully', {
      executed: executedMigrations.length,
      skipped: skippedMigrations.length,
      total: migrations.length
    });

    // List all tables for verification
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    logger.info(`Found ${tablesResult.rows.length} tables in database`);

    process.exit(0);
  } catch (error: any) {
    logger.error('Migration process failed', { 
      error: error.message, 
      stack: error.stack 
    });
    process.exit(1);
  }
}

runAllMigrations();

