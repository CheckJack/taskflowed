const isDevelopment = import.meta.env.DEV;
const isDebugMode = import.meta.env.VITE_ENABLE_DEBUG_MODE === 'true';

export const logger = {
  log: (...args: any[]) => {
    if (isDevelopment || isDebugMode) {
      console.log(...args);
    }
  },
  
  info: (...args: any[]) => {
    if (isDevelopment || isDebugMode) {
      console.info(...args);
    }
    // In production, send to analytics/tracking service
  },
  
  warn: (...args: any[]) => {
    if (isDevelopment || isDebugMode) {
      console.warn(...args);
    }
    // In production, send to error tracking
  },
  
  error: (message: string, error?: any) => {
    if (isDevelopment || isDebugMode) {
      console.error(message, error);
    }
    // In production, send to error tracking service (Sentry, etc.)
    if (import.meta.env.PROD && typeof window !== 'undefined') {
      // Example: Sentry.captureException(error || new Error(message));
    }
  },
  
  debug: (...args: any[]) => {
    if (isDevelopment || isDebugMode) {
      console.debug(...args);
    }
  },
};

