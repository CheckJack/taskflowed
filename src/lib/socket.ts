import { io, Socket } from 'socket.io-client';
import { logger } from './logger';

const WS_URL = import.meta.env.VITE_WS_URL || 'http://localhost:3000';

let socket: Socket | null = null;
let reconnectAttempts = 0;
const maxReconnectAttempts = 10;

function getReconnectDelay(attempt: number): number {
  // Exponential backoff: 1s, 2s, 4s, 8s, 16s, max 30s
  return Math.min(1000 * Math.pow(2, attempt), 30000);
}

export const connectSocket = (token: string): Socket => {
  if (socket?.connected) {
    return socket;
  }

  socket = io(WS_URL, {
    auth: {
      token,
    },
    transports: ['websocket', 'polling'],
  });

  socket.on('connect', () => {
    logger.info('Socket connected');
  });

  socket.on('disconnect', () => {
    logger.info('Socket disconnected');
  });

  socket.on('connect_error', (error) => {
    logger.error('Socket connection error', error);
  });

  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
    reconnectAttempts = 0;
  }
};

export const getSocket = (): Socket | null => {
  return socket;
};

// Helper functions for joining/leaving rooms
export const joinProjectRoom = (projectId: string) => {
  if (socket) {
    socket.emit('join:project', projectId);
  }
};

export const leaveProjectRoom = (projectId: string) => {
  if (socket) {
    socket.emit('leave:project', projectId);
  }
};

export const joinMeetingRoom = (meetingId: string) => {
  if (socket) {
    socket.emit('join:meeting', meetingId);
  }
};

export const leaveMeetingRoom = (meetingId: string) => {
  if (socket) {
    socket.emit('leave:meeting', meetingId);
  }
};

