import { NextApiRequest, NextApiResponse } from 'next';
import { Redis } from '@upstash/redis';
import { Ratelimit } from '@upstash/ratelimit';

// Create a new ratelimiter that allows 10 requests per 10 seconds
const ratelimit = new Ratelimit({
  redis: Redis.fromEnv(),
  limiter: Ratelimit.slidingWindow(10, '10 s'),
  analytics: true,
});

export async function rateLimiter(
  req: NextApiRequest,
  res: NextApiResponse,
  identifier = 'api'
) {
  // Get IP address from trusted header
  const ip = req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'unknown';
  const key = `${identifier}:${Array.isArray(ip) ? ip[0] : ip}`;

  try {
    const { success, limit, reset, remaining } = await ratelimit.limit(key);
    
    // Set rate limit headers
    res.setHeader('X-RateLimit-Limit', limit);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', reset);

    if (!success) {
      res.status(429).json({
        error: 'Too Many Requests',
        message: 'Please try again later',
      });
      return false;
    }
    
    return true;
  } catch (error) {
    console.error('Rate limit error:', error);
    // If rate limiting fails, allow the request but log the error
    return true;
  }
} 