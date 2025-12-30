# TaskFlow Backend API

Express.js + TypeScript backend API for TaskFlow application.

## Setup

### 1. Install Dependencies

```bash
cd backend
npm install
```

### 2. Configure Environment

Copy the example environment file and update with your values:

```bash
cp env.example .env
```

Edit `.env` and set:
- Database connection details
- JWT secrets (use strong random strings in production)
- CORS origin (your frontend URL)

### 3. Database Setup

Make sure PostgreSQL is running and create the database:

```sql
CREATE DATABASE taskflow;
```

Then run the migrations from `../supabase/migrations/` in order. You can use psql:

```bash
psql -U postgres -d taskflow -f ../supabase/migrations/20251218223853_6d781e53-8add-47ca-966a-f8b76c4925e7.sql
# ... run other migrations in order
```

**Important**: The auth routes currently expect an `auth.users` table. You'll need to either:
- Create a users table in your database, OR
- Modify the auth routes to use a different user storage approach

### 4. Run the Server

Development:
```bash
npm run dev
```

Production:
```bash
npm run build
npm start
```

The server will run on `http://localhost:3000` by default.

## API Endpoints

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/signin` - Login
- `POST /api/auth/signout` - Logout
- `GET /api/auth/me` - Get current user

### Projects
- `GET /api/projects` - Get all projects
- `GET /api/projects/:id` - Get project by ID
- `POST /api/projects` - Create project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Tasks
- `GET /api/tasks` - Get all tasks
- `GET /api/tasks/:id` - Get task by ID
- `POST /api/tasks` - Create task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

### Milestones
- `GET /api/milestones` - Get all milestones
- `POST /api/milestones` - Create milestone
- `PUT /api/milestones/:id` - Update milestone
- `DELETE /api/milestones/:id` - Delete milestone

### Meetings
- `GET /api/meetings` - Get all meetings
- `GET /api/meetings/:id` - Get meeting by ID
- `POST /api/meetings` - Create meeting
- `PUT /api/meetings/:id` - Update meeting
- `POST /api/meetings/:id/start` - Start meeting
- `POST /api/meetings/:id/finish` - Finish meeting
- `DELETE /api/meetings/:id` - Delete meeting

## Authentication

All endpoints except `/api/auth/signup` and `/api/auth/signin` require authentication.

Include the JWT token in the Authorization header:
```
Authorization: Bearer <your-jwt-token>
```

## TODO

- [ ] Fix auth routes to use custom users table instead of auth.users
- [ ] Add notifications endpoints
- [ ] Add meeting notes endpoints
- [ ] Add meeting documents endpoints
- [ ] Add file upload endpoints
- [ ] Add activity logs endpoints
- [ ] Implement Socket.io for realtime updates
- [ ] Add error handling middleware
- [ ] Add request validation
- [ ] Add rate limiting
- [ ] Add logging
- [ ] Add tests

## Frontend Integration

Update your frontend `.env` file:
```
VITE_API_URL=http://localhost:3000/api
```

Then replace Supabase calls with API client calls (see `src/lib/api.ts`).

