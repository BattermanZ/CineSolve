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
    // Always log to stdout/stderr for Docker
    if (level === 'error') {
      console.error(JSON.stringify(logMessage));
    } else {
      console.log(JSON.stringify(logMessage));
    }
  }

  info(message: string, data?: any) {
    this.log('INFO', message, data);
  }

  warn(message: string, data?: any) {
    this.log('WARN', message, data);
  }

  error(message: string, data?: any) {
    this.log('ERROR', message, data);
  }
}

export const logger = new Logger();

// Log startup message if we're on the server side
if (typeof window === 'undefined') {
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT || 2356,
    movieOfNightApiHost: process.env.MOVIE_OF_NIGHT_API_HOST ? 'configured' : 'missing'
  });
} 