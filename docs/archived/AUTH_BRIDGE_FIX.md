# Authentication Bridge Fix

## Problem
The frontend uses Supabase for authentication, but meetings API requires backend JWT tokens. Users were getting "No token provided" errors when trying to create meetings.

## Solution
Created an authentication bridge that automatically syncs Supabase users to the backend and retrieves backend tokens.

## Changes Made

### 1. Backend: New Sync Endpoint
Added `/api/auth/sync-supabase` endpoint that:
- Accepts Supabase user ID, email, and name
- Creates or finds the user in the backend database
- Creates/updates the user profile
- Returns a backend JWT token

**File**: `backend/src/routes/auth.ts`

### 2. Frontend: API Client Method
Added `syncSupabaseUser()` method to the API client that:
- Calls the sync endpoint
- Stores the backend token in localStorage

**File**: `src/lib/api.ts`

### 3. Frontend: Auto-Sync in AppContext
Added automatic token synchronization:
- `ensureBackendToken()` function checks for valid backend token
- If missing or invalid, automatically syncs Supabase user
- Called before fetching meetings data and creating meetings

**File**: `src/context/AppContext.tsx`

## How It Works

1. **User authenticates with Supabase** (existing flow)
2. **AppContext detects Supabase user**
3. **Auto-sync triggers**:
   - Checks if backend token exists
   - If not, calls sync endpoint with Supabase user info
   - Backend creates/finds user and returns token
   - Token stored in localStorage as `auth_token`
4. **Meetings API calls** use the backend token automatically

## Testing

### Test Sync Endpoint:
```bash
curl -X POST http://localhost:3000/api/auth/sync-supabase \
  -H "Content-Type: application/json" \
  -d '{
    "supabase_user_id": "test-id",
    "email": "test@example.com",
    "name": "Test User"
  }'
```

Expected response:
```json
{
  "user": {
    "id": "...",
    "email": "test@example.com",
    "name": "Test User"
  },
  "token": "eyJhbGci..."
}
```

### Test Meeting Creation:
1. Sign in with Supabase (existing flow)
2. Try to create a meeting
3. Token should be automatically synced
4. Meeting creation should work

## Notes

- The sync is automatic and transparent to the user
- Token is cached in localStorage
- If token becomes invalid, it's automatically refreshed
- Supabase user ID is used as backend user ID to keep them in sync

## Future Improvements

- Add token refresh mechanism
- Add error handling for sync failures
- Consider making sync happen on app startup instead of on-demand

