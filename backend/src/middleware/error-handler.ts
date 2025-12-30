import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { env } from '../config/env';

export const errorHandler = (
  err: any,
  req: Request,
  res: Response,
  next: NextFunction
) => {
  // Get request ID if available
  const requestId = (req as any).id || 'unknown';

  // Log error with context
  logger.error('Request error', {
    requestId,
    method: req.method,
    path: req.path,
    statusCode: err.status || 500,
    error: {
      name: err.name,
      message: err.message,
      stack: env.NODE_ENV === 'production' ? undefined : err.stack,
    },
    user: (req as any).user?.userId || 'anonymous',
  });

  // Handle validation errors
  if (err.name === 'ValidationError' || err.name === 'ZodError') {
    return res.status(400).json({
      error: 'Validation error',
      details: err.errors || err.message,
      requestId,
    });
  }

  // Handle unauthorized errors
  if (err.name === 'UnauthorizedError') {
    return res.status(401).json({
      error: 'Unauthorized',
      requestId,
    });
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({
      error: 'Invalid or expired token',
      requestId,
    });
  }

  // Handle database errors
  if (err.code && err.code.startsWith('23')) {
    // PostgreSQL constraint errors
    return res.status(400).json({
      error: 'Database constraint violation',
      requestId,
      ...(env.NODE_ENV === 'development' && { details: err.message }),
    });
  }

  // Default error response
  const statusCode = err.status || err.statusCode || 500;
  res.status(statusCode).json({
    error: env.NODE_ENV === 'production' 
      ? 'Internal server error'
      : err.message || 'Internal server error',
    requestId,
    ...(env.NODE_ENV === 'development' && {
      stack: err.stack,
      details: err,
    }),
  });
};

