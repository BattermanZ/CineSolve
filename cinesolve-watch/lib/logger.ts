import winston from 'winston';
import path from 'path';

const logDir = process.env.NODE_ENV === 'production' ? '/app/logs' : path.join(process.cwd(), '..', 'logs');

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'cinesolve-watch' },
  transports: [
    // Always write to console for Docker logs
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

// Add file transport only in non-test environments
if (process.env.NODE_ENV !== 'test') {
  logger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'cinesolve-watch.log'),
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
  
  logger.add(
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

export { logger };

// Log startup message if we're on the server side
if (typeof window === 'undefined') {
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT || 2356,
    movieOfNightApiHost: process.env.MOVIE_OF_NIGHT_API_HOST ? 'configured' : 'missing'
  });
} 