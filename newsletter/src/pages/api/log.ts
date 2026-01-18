import { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { requireInternalAccess } from '@/lib/internal-auth';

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

  try {
    if (!requireInternalAccess(req, res)) {
      return;
    }

    const { level, message } = req.body;
    
    if (!level || !message) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    if (typeof level !== 'string' || typeof message !== 'string') {
      return res.status(400).json({ message: 'Invalid payload' });
    }

    const normalizedLevel = level.toUpperCase();
    const allowed = new Set(['INFO', 'WARN', 'ERROR']);
    if (!allowed.has(normalizedLevel)) {
      return res.status(400).json({ message: 'Invalid log level' });
    }

    const trimmedMessage = message.length > 10_000 ? `${message.slice(0, 10_000)}…` : message;

    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${normalizedLevel}: ${trimmedMessage}\n`;

    await fs.promises.appendFile(logFile, logEntry);

    // Also log to console in development
    if (process.env.NODE_ENV === 'development') {
      console.log(logEntry);
    }

    res.status(200).json({ message: 'Log entry created' });
  } catch (error) {
    console.error('Error writing to log:', error);
    res.status(500).json({ message: 'Failed to write log entry' });
  }
} 
