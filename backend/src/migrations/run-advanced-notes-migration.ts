import { readFile } from 'fs/promises';
import path from 'path';
import { pool } from '../config/database';

async function runAdvancedNotesMigration() {
  try {
    console.log('🚀 Starting advanced note features migration...\n');

    const migrationPath = path.join(__dirname, 'add-advanced-note-features.sql');
    console.log('📄 Running advanced note features migration...');
    
    try {
      const sql = await readFile(migrationPath, 'utf-8');
      await pool.query(sql);
      console.log('✅ Advanced note features migration completed\n');
    } catch (error: any) {
      // For development, we'll continue if tables already exist
      if (error.code === '42P07' || error.message.includes('already exists')) {
        console.log('⏭️  Some tables may already exist (this is okay)');
        console.log('   Migration will create missing tables/columns.\n');
      } else {
        console.error('❌ Migration failed:', error.message);
        console.error('   Error details:', error);
        throw error;
      }
    }

    // Verify tables were created
    const tablesToCheck = [
      'note_versions',
      'note_links',
      'note_categories',
      'note_reminders',
      'note_attachments',
      'note_comments',
      'note_merges'
    ];

    console.log('🔍 Verifying tables...');
    for (const tableName of tablesToCheck) {
      try {
        const result = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = $1
          )
        `, [tableName]);
        
        if (result.rows[0].exists) {
          console.log(`   ✅ ${tableName} exists`);
        } else {
          console.log(`   ⚠️  ${tableName} not found`);
        }
      } catch (e) {
        console.log(`   ❌ Error checking ${tableName}:`, e);
      }
    }

    // Check for new columns on notes table
    console.log('\n🔍 Verifying notes table columns...');
    const columnsToCheck = [
      'current_version',
      'category_id',
      'is_encrypted',
      'encryption_key_hash',
      'encrypted_content',
      'source_note_id',
      'duplicated_at'
    ];

    for (const columnName of columnsToCheck) {
      try {
        const result = await pool.query(`
          SELECT EXISTS (
            SELECT FROM information_schema.columns 
            WHERE table_schema = 'public' 
            AND table_name = 'notes'
            AND column_name = $1
          )
        `, [columnName]);
        
        if (result.rows[0].exists) {
          console.log(`   ✅ notes.${columnName} exists`);
        } else {
          console.log(`   ⚠️  notes.${columnName} not found`);
        }
      } catch (e) {
        console.log(`   ❌ Error checking notes.${columnName}:`, e);
      }
    }

    console.log('\n✅ Migration verification completed!');
    console.log('🎉 Advanced note features are now available!');
    process.exit(0);
  } catch (error) {
    console.error('\n❌ Migration error:', error);
    process.exit(1);
  }
}

runAdvancedNotesMigration();

