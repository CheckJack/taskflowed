# Project ID Foreign Key Fix

## Problem
When creating a meeting with a project_id, the backend was failing with:
```
insert or update on table "meetings" violates foreign key constraint "meetings_project_id_fkey"
```

## Cause
Projects are stored in Supabase, but meetings are stored in the backend database. When a Supabase project_id is used, it doesn't exist in the backend's `projects` table, causing a foreign key constraint violation.

## Solution
The backend now:
1. **Validates project_id** before inserting the meeting
2. **Checks if project exists** in the backend database
3. **Sets project_id to null** if the project doesn't exist (with a warning)
4. **Creates the meeting successfully** without the project reference

## Behavior
- If project_id is provided and exists in backend → meeting is created with project reference
- If project_id is provided but doesn't exist → meeting is created without project reference (warning logged)
- If project_id is null/undefined → meeting is created without project reference

## Future Improvements
To fully support projects:
1. Sync projects from Supabase to backend
2. Or migrate all projects to backend
3. Or create a project sync endpoint similar to user sync

For now, meetings can be created without projects, which works fine.

