import { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';
import { consumeRateLimit } from '@/lib/rate-limit';

// Ensure logs directory exists
const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

// Create or append to log file
const logFile = path.join(logDir, 'cinesolve.log');
if (!fs.existsSync(logFile)) {
  fs.writeFileSync(logFile, '', 'utf8');
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    try {
      if (!requireInternalAccess(req, res)) {
        return;
      }
      if (!consumeRateLimit(req, res, 'api-log', { windowMs: 60_000, max: 30 })) {
        return;
      }

      const { level, message } = req.body;
      
      if (!level || !message) {
        res.status(400).json({ message: 'Missing required fields' });
        return;
      }

      if (typeof level !== 'string' || typeof message !== 'string') {
        res.status(400).json({ message: 'Invalid payload' });
        return;
      }

      const normalizedLevel = level.toUpperCase();
      const allowed = new Set(['INFO', 'WARN', 'ERROR']);
      if (!allowed.has(normalizedLevel)) {
        res.status(400).json({ message: 'Invalid log level' });
        return;
      }

      const sanitizedMessage = message
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/[\u0000-\u001F\u007F]/g, '')
        .trim();
      const trimmedMessage = sanitizedMessage.length > 10_000 ? `${sanitizedMessage.slice(0, 10_000)}…` : sanitizedMessage;

      const timestamp = new Date().toISOString();
      const logEntry = `${timestamp} ${normalizedLevel} CLIENT ${trimmedMessage}\n`;

      await fs.promises.appendFile(logFile, logEntry);

      if (process.env.NODE_ENV === 'development') {
        console.log(logEntry.trimEnd());
      }

      res.status(200).json({ message: 'Log entry created' });
    } catch (error) {
      console.error('Error writing to log:', error);
      res.status(500).json({ message: 'Failed to write log entry' });
    }
  });
} 
