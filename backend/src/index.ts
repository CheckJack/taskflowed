import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { env } from './config/env';

// Routes
import authRoutes from './routes/auth';
import projectRoutes from './routes/projects';
import taskRoutes from './routes/tasks';
import milestoneRoutes from './routes/milestones';
import meetingRoutes from './routes/meetings';
import notificationRoutes from './routes/notifications';
import activityLogRoutes from './routes/activity-logs';
import meetingNoteRoutes from './routes/meeting-notes';
import profileRoutes from './routes/profiles';
import uploadRoutes from './routes/uploads';
import resourceRoutes from './routes/project-resources';
import participantRoutes from './routes/meeting-participants';
import chatMessageRoutes from './routes/chat-messages';
import chatChannelRoutes from './routes/chat-channels';
import chatPresenceRoutes from './routes/chat-presence';
import chatNotificationRoutes from './routes/chat-notifications';
import noteRoutes from './routes/notes';
import taskDependencyRoutes from './routes/task-dependencies';
import taskCommentRoutes from './routes/task-comments';
import taskAttachmentRoutes from './routes/task-attachments';
import taskTemplateRoutes from './routes/task-templates';

// Realtime
import { setupRealtime } from './services/realtime';
import { setIoInstance } from './utils/socket';

// Deadline notifications
import { startDeadlineNotificationScheduler } from './services/deadline-notifications';

// Error handler
import { errorHandler } from './middleware/error-handler';
import { requestLogger } from './middleware/request-logger';
import { logger } from './utils/logger';

// Validate environment variables on startup
try {
  env;
  logger.info('Environment variables validated');
} catch (error: any) {
  logger.error('Environment validation failed', { error: error.message });
  process.exit(1);
}

const app = express();
const PORT = env.PORT;
const CORS_ORIGIN = env.CORS_ORIGIN;

// Middleware
// Security headers - must come before CORS for proper CSP handling
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'", CORS_ORIGIN],
      fontSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
    },
  },
  crossOriginEmbedderPolicy: false, // Allow embedding for WebSocket and API calls
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
}));
app.use(cors({
  origin: CORS_ORIGIN,
  credentials: true,
}));
// Response compression
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware
app.use(requestLogger);

// Serve static files (uploads)
app.use('/uploads', express.static('uploads'));

// Import rate limiters (moved before routes)
import { apiLimiter } from './middleware/rate-limit';

// Health check with dependency checks
app.get('/health', async (req, res) => {
  const health: {
    status: string;
    timestamp: string;
    uptime: number;
    database?: { status: string; responseTime?: number };
    disk?: { status: string; freeSpace?: number };
  } = {
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  };

  // Check database connectivity
  try {
    const startTime = Date.now();
    const { pool } = await import('./config/database');
    await pool.query('SELECT 1');
    const responseTime = Date.now() - startTime;
    health.database = {
      status: 'connected',
      responseTime,
    };
  } catch (error: any) {
    health.status = 'degraded';
    health.database = {
      status: 'disconnected',
    };
    logger.error('Health check: Database connection failed', { error: error.message });
  }

  // Check disk space (simplified - check if uploads directory is accessible)
  try {
    const fs = await import('fs');
    const path = await import('path');
    const { env } = await import('./config/env');
    const uploadDir = path.resolve(env.UPLOAD_DIR);
    
    // Try to write a test file to check disk space
    const testFile = path.join(uploadDir, '.health-check');
    fs.writeFileSync(testFile, 'test');
    fs.unlinkSync(testFile);
    
    health.disk = {
      status: 'accessible',
    };
  } catch (error: any) {
    health.status = 'degraded';
    health.disk = {
      status: 'error',
    };
    logger.error('Health check: Disk check failed', { error: error.message });
  }

  const statusCode = health.status === 'ok' ? 200 : 503;
  res.status(statusCode).json(health);
});

// API versioning - use /api/v1/ prefix
const apiV1 = express.Router();

// Routes with rate limiting
apiV1.use('/auth', authRoutes);
apiV1.use('/projects', apiLimiter, projectRoutes);
apiV1.use('/tasks', apiLimiter, taskRoutes);
apiV1.use('/milestones', apiLimiter, milestoneRoutes);
apiV1.use('/meetings', apiLimiter, meetingRoutes);
apiV1.use('/notifications', apiLimiter, notificationRoutes);
apiV1.use('/activity-logs', apiLimiter, activityLogRoutes);
apiV1.use('/meeting-notes', apiLimiter, meetingNoteRoutes);
apiV1.use('/profiles', apiLimiter, profileRoutes);
apiV1.use('/uploads', uploadRoutes); // Upload limiter applied in route handlers
apiV1.use('/', apiLimiter, resourceRoutes);
apiV1.use('/', apiLimiter, participantRoutes);
apiV1.use('/chat-messages', apiLimiter, chatMessageRoutes);
apiV1.use('/chat-channels', apiLimiter, chatChannelRoutes);
apiV1.use('/chat-presence', apiLimiter, chatPresenceRoutes);
apiV1.use('/chat-notifications', apiLimiter, chatNotificationRoutes);
apiV1.use('/notes', apiLimiter, noteRoutes);
apiV1.use('/task-dependencies', apiLimiter, taskDependencyRoutes);
apiV1.use('/task-comments', apiLimiter, taskCommentRoutes);
apiV1.use('/task-attachments', apiLimiter, taskAttachmentRoutes);
apiV1.use('/task-templates', apiLimiter, taskTemplateRoutes);

// Mount v1 API
app.use('/api/v1', apiV1);

// Legacy API routes - maintained for backward compatibility
// TODO: Monitor usage and remove after frontend migration is complete
// Set LEGACY_API_ENABLED=false to disable legacy routes in production
if (process.env.LEGACY_API_ENABLED !== 'false') {
  logger.info('Legacy API routes enabled for backward compatibility');
  app.use('/api/auth', authRoutes);
  app.use('/api/projects', apiLimiter, projectRoutes);
  app.use('/api/tasks', apiLimiter, taskRoutes);
  app.use('/api/milestones', apiLimiter, milestoneRoutes);
  app.use('/api/meetings', apiLimiter, meetingRoutes);
  app.use('/api/notifications', apiLimiter, notificationRoutes);
  app.use('/api/activity-logs', apiLimiter, activityLogRoutes);
  app.use('/api/meeting-notes', apiLimiter, meetingNoteRoutes);
  app.use('/api/profiles', apiLimiter, profileRoutes);
  app.use('/api/uploads', uploadRoutes);
  app.use('/api', apiLimiter, resourceRoutes);
  app.use('/api', apiLimiter, participantRoutes);
  app.use('/api/chat-messages', apiLimiter, chatMessageRoutes);
  app.use('/api/chat-channels', apiLimiter, chatChannelRoutes);
  app.use('/api/chat-presence', apiLimiter, chatPresenceRoutes);
  app.use('/api/chat-notifications', apiLimiter, chatNotificationRoutes);
  app.use('/api/notes', apiLimiter, noteRoutes);
  app.use('/api/task-dependencies', apiLimiter, taskDependencyRoutes);
  app.use('/api/task-comments', apiLimiter, taskCommentRoutes);
  app.use('/api/task-attachments', apiLimiter, taskAttachmentRoutes);
  app.use('/api/task-templates', apiLimiter, taskTemplateRoutes);
} else {
  logger.info('Legacy API routes disabled');
}

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Error handler (must be last)
app.use(errorHandler);

// Create HTTP server
const httpServer = createServer(app);

// Initialize Socket.io
const io = new Server(httpServer, {
  cors: {
    origin: CORS_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

// Setup realtime features
setupRealtime(io);
setIoInstance(io);

// Start server
const server = httpServer.listen(PORT, () => {
  logger.info('Server started', {
    port: PORT,
    environment: env.NODE_ENV,
    corsOrigin: CORS_ORIGIN,
  });
  
  // Start deadline notification scheduler (runs every hour)
  startDeadlineNotificationScheduler(60);
});

// Graceful shutdown handler
let shutdownInProgress = false;

async function gracefulShutdown(signal: string) {
  if (shutdownInProgress) {
    logger.warn('Shutdown already in progress, forcing exit');
    process.exit(1);
  }

  shutdownInProgress = true;
  logger.info(`Received ${signal}, starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(() => {
    logger.info('HTTP server closed');
  });

  // Close database connections
  try {
    const { pool } = require('./config/database');
    await pool.end();
    logger.info('Database connections closed');
  } catch (error: any) {
    logger.error('Error closing database connections', { error: error.message });
  }

  // Close Socket.io connections
  try {
    io.close(() => {
      logger.info('Socket.io server closed');
    });
  } catch (error: any) {
    logger.error('Error closing Socket.io server', { error: error.message });
  }

  // Give connections time to close, then force exit
  setTimeout(() => {
    logger.info('Graceful shutdown complete');
    process.exit(0);
  }, 10000); // 10 second timeout
}

// Handle shutdown signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught exception', { error: error.message, stack: error.stack });
  gracefulShutdown('uncaughtException');
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any, promise: Promise<any>) => {
  logger.error('Unhandled promise rejection', {
    reason: reason?.message || reason,
    promise,
  });
  gracefulShutdown('unhandledRejection');
});

export { io };

