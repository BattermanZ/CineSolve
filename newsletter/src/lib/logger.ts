import path from 'path';

let logger: any;

// Only import winston on the server side
if (typeof window === 'undefined') {
  const winston = require('winston');
  const logDir = process.env.NODE_ENV === 'production' ? '/app/logs' : path.join(process.cwd(), '..', 'logs');

  logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
    defaultMeta: { service: 'newsletter' },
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
        filename: path.join(logDir, 'newsletter.log'),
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
} else {
  // Client-side logger mock
  logger = {
    info: (...args: any[]) => console.log(...args),
    error: (...args: any[]) => console.error(...args),
    warn: (...args: any[]) => console.warn(...args),
    debug: (...args: any[]) => console.debug(...args),
  };
}

export { logger };