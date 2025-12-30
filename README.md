# TaskFlow

A comprehensive project management application built with React, TypeScript, and Express.js.

## Features

- 📋 **Project Management** - Create and manage multiple projects
- ✅ **Task Management** - Kanban board with drag-and-drop task organization
- 🎯 **Milestones** - Track project milestones and deadlines
- 📝 **Notes System** - Rich text notes with collaboration features
- 🤝 **Meetings** - Schedule and manage team meetings with Jitsi integration
- 💬 **Team Chat** - Real-time chat functionality
- 📊 **Analytics** - Track project progress and team activity
- 📁 **File Management** - Upload and manage project resources
- 👥 **Team Collaboration** - User profiles and team management
- 🔔 **Notifications** - Real-time notifications for updates

## Tech Stack

### Frontend
- **React 18** - UI framework
- **TypeScript** - Type safety
- **Vite** - Build tool
- **React Router** - Routing
- **TanStack Query** - Data fetching and caching
- **shadcn/ui** - UI components
- **Tailwind CSS** - Styling
- **TipTap** - Rich text editor
- **Socket.io Client** - Real-time updates

### Backend
- **Express.js** - Web framework
- **TypeScript** - Type safety
- **PostgreSQL** - Database
- **Socket.io** - Real-time communication
- **JWT** - Authentication
- **Multer** - File uploads

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- PostgreSQL database
- Environment variables configured (see below)

### Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd taskflow/taskflowprod
   ```

2. **Install frontend dependencies**
   ```bash
   npm install
   ```

3. **Install backend dependencies**
   ```bash
   cd backend
   npm install
   ```

4. **Set up environment variables**

   Create `backend/.env` from `backend/env.example`:
   ```bash
   cd backend
   cp env.example .env
   ```

   Configure your `.env` file:
   ```env
   PORT=3000
   DATABASE_URL=postgresql://user:password@localhost:5432/taskflow
   JWT_SECRET=your-secret-key
   JWT_REFRESH_SECRET=your-refresh-secret-key
   CORS_ORIGIN=http://localhost:8080
   ```

   Create `.env` in the root for frontend:
   ```env
   VITE_API_URL=http://localhost:3000/api
   ```

5. **Set up the database**

   Create the database:
   ```bash
   createdb taskflow
   ```

   Run migrations:
   ```bash
   cd backend
   npm run migrate
   ```

6. **Start the development servers**

   Backend (Terminal 1):
   ```bash
   cd backend
   npm run dev
   ```

   Frontend (Terminal 2):
   ```bash
   npm run dev
   ```

   The application will be available at:
   - Frontend: http://localhost:8080
   - Backend API: http://localhost:3000

## Project Structure

```
taskflowprod/
├── backend/              # Express.js backend
│   ├── src/
│   │   ├── routes/      # API routes
│   │   ├── middleware/  # Auth & error handling
│   │   ├── config/      # Database config
│   │   └── services/    # Business logic
│   └── uploads/         # Uploaded files
├── src/                 # React frontend
│   ├── components/      # React components
│   ├── hooks/           # Custom hooks
│   ├── lib/             # Utilities & API client
│   └── pages/           # Page components
└── supabase/            # Legacy Supabase config (archived)
```

## API Documentation

### Authentication
- `POST /api/auth/signup` - Register new user
- `POST /api/auth/signin` - Login
- `POST /api/auth/signout` - Logout
- `GET /api/auth/me` - Get current user

### Projects
- `GET /api/projects` - List projects
- `POST /api/projects` - Create project
- `GET /api/projects/:id` - Get project
- `PUT /api/projects/:id` - Update project
- `DELETE /api/projects/:id` - Delete project

### Tasks
- `GET /api/tasks` - List tasks
- `POST /api/tasks` - Create task
- `PUT /api/tasks/:id` - Update task
- `DELETE /api/tasks/:id` - Delete task

See `backend/README.md` for complete API documentation.

## Development

### Running Tests
```bash
# Backend tests (when implemented)
cd backend
npm test

# Frontend tests (when implemented)
npm test
```

### Building for Production

Frontend:
```bash
npm run build
```

Backend:
```bash
cd backend
npm run build
npm start
```

## Migration Notes

This project has been migrated from Supabase to a custom backend API. Some legacy Supabase integrations may still exist for features not yet fully migrated (time tracking, credentials management, etc.).

## Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## License

[Your License Here]

## Support

For issues and questions, please open an issue on GitHub.
