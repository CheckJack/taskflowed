# Migration Instructions for Meetings Feature

## Steps to Apply the Migration

1. Go to https://supabase.com/dashboard
2. Select your project (project ID: ubiyleoacyiaecyjgihb)
3. Click on "SQL Editor" in the left sidebar
4. Click "New Query"
5. Copy and paste the SQL from `supabase/migrations/20251222000000_create_meetings_tables.sql`
6. Click "Run" or press Cmd+Enter (Mac) / Ctrl+Enter (Windows/Linux)
7. Wait for the migration to complete

## What This Migration Creates

- `meetings` table - Stores meeting information
- `meeting_participants` table - Links users to meetings
- `meeting_notes` table - Stores meeting notes
- `meeting_documents` table - Stores uploaded documents
- Row Level Security (RLS) policies
- Indexes for performance
- Triggers for automatic timestamp updates

## Optional: Create Storage Bucket for Documents

If you want document uploads to work, you also need to:

1. Go to Storage in the Supabase dashboard
2. Click "New bucket"
3. Name it: `meeting-documents`
4. Make it public or private (depending on your needs)
5. Click "Create bucket"

Note: Meetings will work without the storage bucket, but document uploads will fail until it's created.

