interface LogMessage {
  level: string;
  message: string;
  timestamp: string;
  data?: any;
}

class Logger {
  private formatMessage(level: string, message: string, data?: any): LogMessage {
    return {
      level,
      message,
      timestamp: new Date().toISOString(),
      ...(data && { data })
    };
  }

  private log(level: string, message: string, data?: any) {
    const logMessage = this.formatMessage(level, message, data);
    
    // In development, log to console
    if (process.env.NODE_ENV !== 'production') {
      console.log(`${logMessage.timestamp} [${level.toUpperCase()}] ${message}`, data || '');
    }
    
    // In production, you might want to send logs to a service
    // TODO: Implement production logging
  }

  info(message: string, data?: any) {
    this.log('info', message, data);
  }

  warn(message: string, data?: any) {
    this.log('warn', message, data);
  }

  error(message: string, data?: any) {
    this.log('error', message, data);
  }
}

export const logger = new Logger();

// Log startup message if we're on the server side and this is the main module
if (typeof window === 'undefined' && require.main === module) {
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT || 2356,
    movieOfNightApiHost: process.env.MOVIE_OF_NIGHT_API_HOST ? 'configured' : 'missing'
  });
} 