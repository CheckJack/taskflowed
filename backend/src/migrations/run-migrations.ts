import { readFile } from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';
import { logger } from '../utils/logger';

async function runMigrations() {
  try {
    logger.info('Starting database migrations (legacy runner)...');

    // Run the complete schema migration
    const schemaMigrationPath = path.join(__dirname, 'create-complete-schema.sql');
    logger.info('Running complete schema migration...');
    
    try {
      const sql = await readFile(schemaMigrationPath, 'utf-8');
      await pool.query(sql);
      logger.info('Complete schema migration completed');
    } catch (error: any) {
      // For development, we'll continue if tables already exist
      if (error.code === '42P07' || error.message.includes('already exists')) {
        logger.warn('Schema already exists (some tables may already be created)');
        logger.info('If you need a fresh start, drop the database and recreate it.');
      } else {
        logger.error('Schema migration failed', { error: error.message, stack: error.stack });
        throw error;
      }
    }

    // Test connection
    const result = await pool.query('SELECT NOW() as current_time');
    logger.info('Database connection successful', { serverTime: result.rows[0].current_time });

    // List all tables
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      ORDER BY table_name
    `);
    
    logger.info(`Found ${tablesResult.rows.length} tables`);
    tablesResult.rows.forEach((row: any) => {
      logger.debug(`Table: ${row.table_name}`);
    });

    logger.info('All migrations completed successfully!');
    process.exit(0);
  } catch (error: any) {
    logger.error('Migration error', { error: error.message, stack: error.stack });
    process.exit(1);
  }
}

runMigrations();

