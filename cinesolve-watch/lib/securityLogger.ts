import winston from 'winston';

const securityLogger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  defaultMeta: { service: 'security' },
  transports: [
    // Write to console in all environments for Edge compatibility
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    })
  ]
});

export function logSecurityEvent(
  eventType: string,
  severity: 'info' | 'warn' | 'error',
  details: Record<string, unknown>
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
