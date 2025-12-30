import { Server } from 'socket.io';
import { verifyToken } from '../utils/auth';
import { logger } from '../utils/logger';

interface SocketUser {
  userId: string;
  email: string;
}

export const setupRealtime = (io: Server) => {
  // Authentication middleware for Socket.io
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization;
      if (!token) {
        return next(new Error('Authentication error: No token provided'));
      }

      const extractedToken = typeof token === 'string' && token.startsWith('Bearer ')
        ? token.substring(7)
        : token;

      const decoded = verifyToken(extractedToken);
      (socket as any).user = decoded;
      next();
    } catch (error) {
      next(new Error('Authentication error: Invalid token'));
    }
  });

  io.on('connection', (socket) => {
    const user = (socket as any).user as SocketUser;
    logger.info('Socket user connected', { userId: user.userId });

    // Join user's personal room
    socket.join(`user:${user.userId}`);

    // Join project rooms if needed
    socket.on('join:project', (projectId: string) => {
      socket.join(`project:${projectId}`);
    });

    socket.on('leave:project', (projectId: string) => {
      socket.leave(`project:${projectId}`);
    });

    // Join meeting room
    socket.on('join:meeting', (meetingId: string) => {
      socket.join(`meeting:${meetingId}`);
    });

    socket.on('leave:meeting', (meetingId: string) => {
      socket.leave(`meeting:${meetingId}`);
    });

    // Join chat room (all users join the same chat room)
    socket.on('join:chat', () => {
      socket.join('chat:global');
    });

    socket.on('leave:chat', () => {
      socket.leave('chat:global');
    });

    // Join specific chat channel
    socket.on('join:chat-channel', (channelId: string) => {
      socket.join(`chat:channel:${channelId}`);
    });

    socket.on('leave:chat-channel', (channelId: string) => {
      socket.leave(`chat:channel:${channelId}`);
    });

    // Typing indicators
    socket.on('chat:typing-start', (data: { channel_id?: string; recipient_id?: string }) => {
      if (data.channel_id) {
        socket.to(`chat:channel:${data.channel_id}`).emit('chat:typing', {
          user_id: user.userId,
          typing: true
        });
      } else if (data.recipient_id) {
        socket.to(`user:${data.recipient_id}`).emit('chat:typing', {
          user_id: user.userId,
          typing: true
        });
      } else {
        socket.to('chat:global').emit('chat:typing', {
          user_id: user.userId,
          typing: true
        });
      }
    });

    socket.on('chat:typing-stop', (data: { channel_id?: string; recipient_id?: string }) => {
      if (data.channel_id) {
        socket.to(`chat:channel:${data.channel_id}`).emit('chat:typing', {
          user_id: user.userId,
          typing: false
        });
      } else if (data.recipient_id) {
        socket.to(`user:${data.recipient_id}`).emit('chat:typing', {
          user_id: user.userId,
          typing: false
        });
      } else {
        socket.to('chat:global').emit('chat:typing', {
          user_id: user.userId,
          typing: false
        });
      }
    });

    socket.on('disconnect', () => {
      logger.info('Socket user disconnected', { userId: user.userId });
    });
  });
};

// Helper functions to emit events
export const emitNotification = (io: Server, userId: string, notification: any) => {
  io.to(`user:${userId}`).emit('notification', notification);
};

export const emitProjectUpdate = (io: Server, projectId: string, data: any) => {
  io.to(`project:${projectId}`).emit('project:update', data);
};

export const emitMeetingUpdate = (io: Server, meetingId: string, data: any) => {
  io.to(`meeting:${meetingId}`).emit('meeting:update', data);
};

export const emitTaskUpdate = (io: Server, projectId: string, task: any) => {
  io.to(`project:${projectId}`).emit('task:update', task);
};

export const emitChatMessage = (io: Server, message: any) => {
  if (message.channel_id) {
    io.to(`chat:channel:${message.channel_id}`).emit('chat:message', message);
  } else if (message.recipient_id) {
    // Direct message - emit to both users
    io.to(`user:${message.user_id}`).emit('chat:message', message);
    io.to(`user:${message.recipient_id}`).emit('chat:message', message);
  } else {
    io.to('chat:global').emit('chat:message', message);
  }
};

export const emitChatMessagesRead = (io: Server, data: { user_id: string; message_ids: string[] }) => {
  io.to('chat:global').emit('chat:messages-read', data);
};

export const emitChatMessagesDeleted = (io: Server) => {
  io.to('chat:global').emit('chat:messages-deleted', {});
};

