# Debugging Meeting Creation Errors

## How to See Detailed Errors

### 1. Check Browser Console
The frontend now logs detailed error information to the console. Look for:
- "Failed to create meeting:" - shows the error object
- "Error details:" - shows the full error response from backend

### 2. Check Backend Logs
The backend server logs errors to the terminal. Look for:
- "Create meeting error:" - shows the error
- "Error details:" - shows error message, code, and stack trace

### 3. Common Errors and Solutions

#### "No token provided"
- **Cause**: Backend token not in localStorage
- **Solution**: The sync should happen automatically, but check browser console for sync errors

#### Foreign Key Constraint Error
- **Cause**: Referenced ID doesn't exist (user_id, project_id, etc.)
- **Solution**: Ensure all referenced IDs exist in the database

#### Database Connection Error
- **Cause**: PostgreSQL not running or wrong credentials
- **Solution**: Check backend/.env and ensure PostgreSQL is running

#### Invalid UUID Format
- **Cause**: IDs not in proper UUID format
- **Solution**: Check that Supabase user IDs are valid UUIDs

### 4. Test Backend Directly

```bash
# Get a valid token first by syncing
TOKEN=$(curl -s -X POST http://localhost:3000/api/auth/sync-supabase \
  -H "Content-Type: application/json" \
  -d '{"supabase_user_id":"your-user-id","email":"your@email.com","name":"Your Name"}' \
  | python3 -c "import sys, json; print(json.load(sys.stdin)['token'])")

# Test meeting creation
curl -X POST http://localhost:3000/api/meetings \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $TOKEN" \
  -d '{
    "title": "Test Meeting",
    "scheduled_at": "2025-12-25T10:00:00Z",
    "expected_duration_minutes": 60
  }' | python3 -m json.tool
```

### 5. Enable Detailed Logging

The backend now shows detailed error messages in development mode. Check the terminal where the backend is running for:
- Error messages
- SQL error codes
- Stack traces

