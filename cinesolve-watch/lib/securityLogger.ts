import winston from 'winston';
import path from 'path';

const logDir = process.env.NODE_ENV === 'production' ? '/app/logs' : path.join(process.cwd(), '..', 'logs');

const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'security' },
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
  securityLogger.add(
    new winston.transports.File({
      filename: path.join(logDir, 'security.log'),
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json()
      )
    })
  );
}

export function logSecurityEvent(
  eventType: string,
  severity: 'info' | 'warn' | 'error',
  details: Record<string, any>
) {
  const logData = {
    eventType,
    ...details,
    timestamp: new Date().toISOString()
  };

  switch (severity) {
    case 'error':
      securityLogger.error('Security event', logData);
      break;
    case 'warn':
      securityLogger.warn('Security event', logData);
      break;
    default:
      securityLogger.info('Security event', logData);
  }
}

// Security event types
export const SecurityEventType = {
  AUTH_FAILURE: 'auth_failure',
  RATE_LIMIT_EXCEEDED: 'rate_limit_exceeded',
  INVALID_INPUT: 'invalid_input',
  CSRF_VIOLATION: 'csrf_violation',
  SUSPICIOUS_REQUEST: 'suspicious_request',
  ACCESS_DENIED: 'access_denied',
  HTML_VALIDATION_FAILURE: 'html_validation_failure',
  API_ERROR: 'api_error'
} as const;

export type SecurityEventType = typeof SecurityEventType[keyof typeof SecurityEventType];

export { securityLogger }; 