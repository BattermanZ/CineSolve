import { NextApiRequest, NextApiResponse } from 'next';
import { logger } from './logger';
import crypto from 'crypto';

// API key validation with timing-safe comparison
function safeCompare(a: string, b: string) {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return crypto.timingSafeEqual(bufA, bufB);
}

export function validateApiKey(req: NextApiRequest): boolean {
  try {
    const apiKey = req.headers['x-api-key'];
    const storedKey = process.env.NEWSLETTER_API_KEY;

    if (!apiKey || !storedKey) {
      return false;
    }

    // Use timing-safe comparison to prevent timing attacks
    return typeof apiKey === 'string' && 
           typeof storedKey === 'string' && 
           apiKey.length === storedKey.length && 
           safeCompare(apiKey, storedKey);
  } catch (error) {
    logger.error('API key validation error:', { error });
    return false;
  }
}

export function withAuth(handler: Function) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    // Only allow specific HTTP methods
    if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method || '')) {
      res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
      return res.status(405).json({ error: 'Method not allowed' });
    }

    // Validate API key
    if (!validateApiKey(req)) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Add security headers
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    try {
      return await handler(req, res);
    } catch (error) {
      logger.error('API handler error:', { error });
      return res.status(500).json({ error: 'Internal server error' });
    }
  };
} 