import fs from 'fs';
import path from 'path';

const LOG_FILE = path.join(process.cwd(), 'logs', 'cinesolve.log');

// Ensure logs directory exists
if (typeof window === 'undefined' && !fs.existsSync(path.dirname(LOG_FILE))) {
  fs.mkdirSync(path.dirname(LOG_FILE), { recursive: true });
}

function formatLogMessage(level: string, message: string, meta?: any): string {
  const timestamp = new Date().toISOString();
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : '';
  return `[${timestamp}] ${level}: ${message}${metaStr}\n`;
}

function writeToFile(message: string) {
  if (typeof window === 'undefined') {
    fs.appendFileSync(LOG_FILE, message);
  }
}

export const logger = {
  info: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('info', message, meta);
    console.log(logMessage);
    writeToFile(logMessage);
  },
  
  error: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('error', message, meta);
    console.error(logMessage);
    writeToFile(logMessage);
  },
  
  warn: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('warn', message, meta);
    console.warn(logMessage);
    writeToFile(logMessage);
  },
  
  debug: (message: string, meta?: any) => {
    const logMessage = formatLogMessage('debug', message, meta);
    console.debug(logMessage);
    writeToFile(logMessage);
  }
}; 