# Frontend Migration Guide: Supabase → Custom API

This guide explains how to migrate the frontend from Supabase to the custom API.

## Steps

### 1. Update Environment Variables

Add to `.env`:
```
VITE_API_URL=http://localhost:3000/api
VITE_WS_URL=ws://localhost:3000
```

### 2. Replace useAuth Hook

Replace `src/hooks/useAuth.tsx` with `src/hooks/useAuth-new.tsx`:

```bash
mv src/hooks/useAuth.tsx src/hooks/useAuth-backup.tsx
mv src/hooks/useAuth-new.tsx src/hooks/useAuth.tsx
```

### 3. Update AppContext

The AppContext needs to replace all `supabase.from()` calls with API calls. Key changes:

**Before:**
```typescript
const { data } = await supabase.from('projects').select('*');
```

**After:**
```typescript
const data = await api.getProjects();
```

**Main replacements:**
- `supabase.from('projects')` → `api.getProjects()`
- `supabase.from('tasks')` → `api.getTasks()`
- `supabase.from('meetings')` → `api.getMeetings()`
- etc.

### 4. Update Realtime Subscriptions

Replace Supabase realtime with Socket.io client:

**Install socket.io-client:**
```bash
npm install socket.io-client
```

**Create Socket client:**
```typescript
import { io } from 'socket.io-client';

const socket = io(import.meta.env.VITE_WS_URL || 'ws://localhost:3000', {
  auth: {
    token: localStorage.getItem('auth_token')
  }
});
```

### 5. File Uploads

Update file upload logic to use FormData:

**Before (Supabase Storage):**
```typescript
await supabase.storage.from('bucket').upload(path, file);
```

**After (API):**
```typescript
await api.uploadMeetingDocument(meetingId, file, documentName);
```

## Complete Migration Checklist

- [ ] Update environment variables
- [ ] Replace useAuth hook
- [ ] Update AppContext to use API client
- [ ] Replace all Supabase queries with API calls
- [ ] Replace realtime subscriptions with Socket.io
- [ ] Update file upload components
- [ ] Test authentication flow
- [ ] Test CRUD operations
- [ ] Test file uploads
- [ ] Test realtime features

## Testing

1. Start backend: `cd backend && npm run dev`
2. Start frontend: `npm run dev`
3. Test login/signup
4. Test creating projects, tasks, meetings
5. Test file uploads
6. Test realtime updates

