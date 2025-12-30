# Backend Setup Guide

## Prerequisites

- Node.js 18+ installed
- PostgreSQL 14+ installed and running
- npm or yarn

## Setup Steps

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
cp env.example .env
```

Edit `.env` and configure:
- Database connection (DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD)
- JWT secrets (generate strong random strings)
- CORS origin (your frontend URL)
- Upload directory path

### 3. Create Database

```sql
CREATE DATABASE taskflow;
```

### 4. Run Migrations

The migrations will create all necessary tables. You can run them manually or use the migration script:

**Option A: Use the migration script**
```bash
npm run migrate
```

**Option B: Run migrations manually**
Copy all SQL files from `../supabase/migrations/` and run them in order using psql or your PostgreSQL client.

**Important:** Also run `src/migrations/create-users-table.sql` to create the users table for authentication.

### 5. Start the Server

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm start
```

The server will start on `http://localhost:3000` by default.

## API Endpoints

The API is available at `http://localhost:3000/api`

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/signin` - Login
- `GET /api/auth/me` - Get current user
- `POST /api/auth/signout` - Logout

### Resources
- `/api/projects` - Projects CRUD
- `/api/tasks` - Tasks CRUD
- `/api/milestones` - Milestones CRUD
- `/api/meetings` - Meetings CRUD
- `/api/notifications` - Notifications
- `/api/profiles` - User profiles
- `/api/uploads` - File uploads
- `/api/activity-logs` - Activity logs

See `README.md` for full API documentation.

## Testing

Test the API with curl:

```bash
# Health check
curl http://localhost:3000/health

# Sign up
curl -X POST http://localhost:3000/api/auth/signup \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123","name":"Test User"}'

# Sign in
curl -X POST http://localhost:3000/api/auth/signin \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password123"}'
```

## Troubleshooting

### Database Connection Errors

- Verify PostgreSQL is running: `pg_isready`
- Check database credentials in `.env`
- Ensure database exists: `psql -l | grep taskflow`

### Port Already in Use

Change the PORT in `.env` or kill the process using port 3000:
```bash
lsof -ti:3000 | xargs kill
```

### Migration Errors

If migrations fail, check:
- Database connection is working
- All required tables from previous migrations exist
- No conflicting constraints

