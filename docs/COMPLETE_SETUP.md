# Complete Setup Guide: Independent Backend

This guide will help you set up the complete independent backend system.

## Backend Setup

### 1. Install Backend Dependencies

```bash
cd backend
npm install
```

### 2. Configure Backend Environment

```bash
cp env.example .env
```

Edit `.env` with your settings:
- Database connection details
- JWT secrets (generate strong random strings)
- CORS origin (frontend URL)
- Upload directory

### 3. Setup Database

```sql
CREATE DATABASE taskflow;
```

### 4. Run Migrations

**Option A: Automatic (Recommended)**
```bash
npm run migrate
```

**Option B: Manual**
Run all SQL files from `supabase/migrations/` in order, plus `src/migrations/create-users-table.sql`

### 5. Start Backend Server

```bash
npm run dev
```

Backend will run on `http://localhost:3000`

## Frontend Setup

### 1. Install Socket.io Client

```bash
npm install socket.io-client
```

### 2. Update Environment Variables

Add to frontend `.env`:
```
VITE_API_URL=http://localhost:3000/api
VITE_WS_URL=http://localhost:3000
```

### 3. Replace useAuth

The new auth hook is ready at `src/hooks/useAuth-new.tsx`. When ready to migrate:

```bash
# Backup old version
mv src/hooks/useAuth.tsx src/hooks/useAuth-supabase-backup.tsx
# Use new version
mv src/hooks/useAuth-new.tsx src/hooks/useAuth.tsx
```

### 4. Update AppContext

Replace Supabase calls with API calls. See `FRONTEND_MIGRATION_GUIDE.md` for details.

## Testing

1. **Test Backend API:**
   ```bash
   curl http://localhost:3000/health
   ```

2. **Test Authentication:**
   - Sign up a new user
   - Sign in
   - Verify JWT token is stored

3. **Test CRUD Operations:**
   - Create a project
   - Create tasks
   - Create meetings
   - Verify data persistence

4. **Test File Uploads:**
   - Upload a document to a meeting
   - Verify file is saved
   - Download the file

## Deployment

### Backend Deployment Options

**Railway (Easiest):**
1. Push backend code to GitHub
2. Connect Railway to repo
3. Set environment variables
4. Deploy

**Render:**
1. Create new Web Service
2. Connect to GitHub repo
3. Set build command: `npm install && npm run build`
4. Set start command: `npm start`
5. Set environment variables

**Self-hosted VPS:**
1. Install Node.js and PostgreSQL
2. Clone repo
3. Set up environment
4. Run migrations
5. Use PM2 or systemd to run server

### Frontend Deployment

**Vercel (Recommended for React):**
1. Connect GitHub repo
2. Set build command: `npm run build`
3. Set output directory: `dist`
4. Set environment variables
5. Deploy

**Netlify:**
1. Connect GitHub repo
2. Set build command: `npm run build`
3. Set publish directory: `dist`
4. Set environment variables
5. Deploy

## Security Checklist

- [ ] Use strong JWT secrets (32+ characters, random)
- [ ] Enable HTTPS in production
- [ ] Set secure CORS origins
- [ ] Use environment variables for all secrets
- [ ] Enable rate limiting
- [ ] Set up database backups
- [ ] Use connection pooling
- [ ] Validate all user inputs
- [ ] Sanitize file uploads
- [ ] Set up logging and monitoring

## Next Steps

1. Test all features thoroughly
2. Migrate data from Supabase if needed
3. Set up monitoring (Sentry, LogRocket, etc.)
4. Set up CI/CD pipeline
5. Configure production environment
6. Deploy to production

## Support

For issues or questions:
- Check backend logs: `npm run dev` output
- Check database connection
- Verify environment variables
- Review API endpoint responses
- Check browser console for frontend errors

