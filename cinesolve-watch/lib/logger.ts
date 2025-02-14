// Mark this file as server-side
'use server';

import winston from 'winston';
import path from 'path';

const logDir = process.env.NODE_ENV === 'production' ? '/app/logs' : path.join(process.cwd(), '..', 'logs');

// Create console-only logger for client-side
const clientLogger = {
  info: (...args: any[]) => console.log(...args),
  error: (...args: any[]) => console.error(...args),
  warn: (...args: any[]) => console.warn(...args),
  debug: (...args: any[]) => console.debug(...args),
};

// Create full logger for server-side
const serverLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'cinesolve-watch' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// Add file transports in non-test environments
if (process.env.NODE_ENV !== 'test') {
  serverLogger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'cinesolve-watch.log'),
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
  
  serverLogger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'error.log'),
      level: 'error',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
}

// Export the appropriate logger based on environment
export const logger = typeof window === 'undefined' ? serverLogger : clientLogger;

// Log startup message if we're on the server side
if (typeof window === 'undefined') {
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT || 2356,
    movieOfNightApiHost: process.env.MOVIE_OF_NIGHT_API_HOST ? 'configured' : 'missing'
  });
} 