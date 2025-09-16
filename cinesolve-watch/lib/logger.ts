interface LogMessage {
  level: string;
  message: string;
  timestamp: string;
  data?: unknown;
}

class Logger {
  private formatMessage(level: string, message: string, data?: unknown): LogMessage {
    const logMessage: LogMessage = {
      level,
      message,
      timestamp: new Date().toISOString()
    };

    if (typeof data !== 'undefined') {
      logMessage.data = data;
    }

    return logMessage;
  }

  private log(level: string, message: string, data?: unknown) {
    const logMessage = this.formatMessage(level, message, data);
    // Always log to stdout/stderr for Docker
    if (level === 'error') {
      console.error(JSON.stringify(logMessage));
    } else {
      console.log(JSON.stringify(logMessage));
    }
  }

  info(message: string, data?: unknown) {
    this.log('INFO', message, data);
  }

  warn(message: string, data?: unknown) {
    this.log('WARN', message, data);
  }

  error(message: string, data?: unknown) {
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
