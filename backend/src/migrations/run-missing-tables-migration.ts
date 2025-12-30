import { readFile } from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';

async function runMigration() {
  try {
    console.log('🚀 Running migration: Add missing tables and columns...\n');

    // Read the migration file
    const migrationPath = path.join(__dirname, '../../../supabase/migrations/20251224000000_add_missing_tables_and_columns.sql');
    console.log('📄 Reading migration file...');
    
    const sql = await readFile(migrationPath, 'utf-8');
    
    // Run the migration
    console.log('🔄 Executing migration...');
    await pool.query(sql);
    
    console.log('✅ Migration completed successfully!\n');

    // Verify tables were created
    const tablesResult = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('user_preferences', 'api_keys', 'user_presence')
      ORDER BY table_name
    `);
    
    console.log(`📊 Created tables:`);
    tablesResult.rows.forEach((row: any) => {
      console.log(`   ✅ ${row.table_name}`);
    });

    // Check chat_messages columns
    const columnsResult = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'chat_messages'
      AND column_name IN ('channel_id', 'recipient_id', 'parent_message_id', 'thread_id', 'reactions', 'is_pinned', 'is_edited')
      ORDER BY column_name
    `);
    
    console.log(`\n📊 Added columns to chat_messages:`);
    columnsResult.rows.forEach((row: any) => {
      console.log(`   ✅ ${row.column_name}`);
    });

    console.log('\n✅ All done! You can now restart your backend server.');
    process.exit(0);
  } catch (error: any) {
    console.error('\n❌ Migration error:', error.message);
    if (error.detail) {
      console.error('   Details:', error.detail);
    }
    if (error.code) {
      console.error('   Error code:', error.code);
    }
    process.exit(1);
  }
}

runMigration();

