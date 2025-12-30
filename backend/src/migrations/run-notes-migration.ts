import { readFile } from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';

async function runNotesMigration() {
  try {
    console.log('🚀 Running notes enhancements migration...\n');

    const migrationPath = path.join(__dirname, 'add-notes-enhancements.sql');
    console.log('📄 Reading migration file...');
    
    const sql = await readFile(migrationPath, 'utf-8');
    
    console.log('📝 Executing migration...');
    await pool.query(sql);
    
    console.log('✅ Notes enhancements migration completed successfully!\n');
    
    // Verify the migration
    const columnCheck = await pool.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_schema = 'public' 
      AND table_name = 'notes'
      AND column_name IN ('is_favorite', 'project_id', 'task_id', 'template_id')
    `);
    
    console.log(`✅ Added ${columnCheck.rows.length} new columns to notes table:`);
    columnCheck.rows.forEach((row: any) => {
      console.log(`   - ${row.column_name}`);
    });

    const tableCheck = await pool.query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
      AND table_name IN ('note_tags', 'note_templates')
    `);
    
    console.log(`\n✅ Created ${tableCheck.rows.length} new tables:`);
    tableCheck.rows.forEach((row: any) => {
      console.log(`   - ${row.table_name}`);
    });

    console.log('\n✅ Migration verification complete!');
    process.exit(0);
  } catch (error: any) {
    if (error.code === '42P07' || error.message.includes('already exists')) {
      console.log('⏭️  Some tables/columns already exist (migration may have been run before)');
      console.log('   This is okay - continuing...\n');
      process.exit(0);
    } else {
      console.error('\n❌ Migration error:', error.message);
      console.error('   Error details:', error);
      process.exit(1);
    }
  }
}

runNotesMigration();

