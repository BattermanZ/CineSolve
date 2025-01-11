import fs from 'fs';
import path from 'path';

// Point to the root logs directory
const LOG_FILE = path.join('..', 'logs', 'cinesolve-watch.log');

function ensureLogDirectory() {
  // Only run on server side
  if (typeof window !== 'undefined') return;

  try {
    const logDir = path.join(process.cwd(), '..', 'logs');
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
  } catch (error) {
    console.error('Failed to create log directory:', error);
  }
}

function formatDate(): string {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function formatLogMessage(level: string, message: string, meta?: any): string {
  const timestamp = formatDate();
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
  return `${timestamp} [${level.toUpperCase()}] ${message}${metaStr}\n`;
}

function writeToFile(message: string) {
  // Only run on server side
  if (typeof window !== 'undefined') return;

  try {
    ensureLogDirectory();
    fs.appendFileSync(LOG_FILE, message);
  } catch (error) {
    console.error('Failed to write to log file:', error);
  }
}

function writeToConsole(level: string, message: string) {
  if (typeof window === 'undefined') {
    const output = level === 'error' ? process.stderr : process.stdout;
    output.write(message);
  } else {
    const logMessage = message.trim();
    switch (level) {
      case 'error':
        console.error(logMessage);
        break;
      case 'warn':
        console.warn(logMessage);
        break;
      case 'debug':
        console.debug(logMessage);
        break;
      default:
        console.log(logMessage);
    }
  }
}

export const logger = {
  info: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('info', message, meta);
    writeToConsole('info', logMessage);
    writeToFile(logMessage);
  },
  
  error: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('error', message, meta);
    writeToConsole('error', logMessage);
    writeToFile(logMessage);
  },
  
  warn: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('warn', message, meta);
    writeToConsole('warn', logMessage);
    writeToFile(logMessage);
  },
  
  debug: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('debug', message, meta);
    writeToConsole('debug', logMessage);
    writeToFile(logMessage);
  }
};

// Log startup message if we're on the server side and this is the main module
if (typeof window === 'undefined' && require.main === module) {
  logger.info('CineSolve Watch application starting up', {
    nodeEnv: process.env.NODE_ENV,
    port: process.env.PORT || 2356,
    movieOfNightApiHost: process.env.MOVIE_OF_NIGHT_API_HOST ? 'configured' : 'missing'
  });
} 