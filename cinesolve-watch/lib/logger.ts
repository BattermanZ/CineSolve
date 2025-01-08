import path from 'path';
import fs from 'fs';
import { createLogger, format, transports } from 'winston';
const { combine, timestamp, printf } = format;

// Ensure logs directory exists
const logsDir = path.join(process.cwd(), '..', 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

const logFormat = printf(({ level, message, timestamp }) => {
  return `${timestamp} ${level}: ${message}`;
});

const logger = createLogger({
  format: combine(
    timestamp(),
    logFormat
  ),
  transports: [
    new transports.File({
      filename: path.join(logsDir, 'cinesolve-watch.log'),
      level: 'info'
    }),
    new transports.Console({
      level: 'info'
    })
  ]
});

export default logger; 