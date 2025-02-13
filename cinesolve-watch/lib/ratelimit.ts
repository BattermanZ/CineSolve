import { logger } from './logger';

interface RateLimitInfo {
  count: number;
  resetAt: number;
}

class RateLimiter {
  private store: Map<string, RateLimitInfo>;
  private readonly limit: number;
  private readonly windowMs: number;
  private cleanupInterval: NodeJS.Timeout;

  constructor(limit: number = 60, windowMs: number = 60000) {
    this.store = new Map();
    this.limit = limit;
    this.windowMs = windowMs;

    // Run cleanup every minute
    this.cleanupInterval = setInterval(() => this.cleanup(), 60000);
  }

  async limit(key: string): Promise<{
    success: boolean;
    limit: number;
    remaining: number;
    reset: number;
  }> {
    const now = Date.now();
    const info = this.store.get(key);

    if (!info || now > info.resetAt) {
      // First request or window expired
      this.store.set(key, {
        count: 1,
        resetAt: now + this.windowMs
      });

      return {
        success: true,
        limit: this.limit,
        remaining: this.limit - 1,
        reset: Math.ceil((now + this.windowMs) / 1000)
      };
    }

    // Increment counter
    info.count++;

    // Check if over limit
    if (info.count > this.limit) {
      return {
        success: false,
        limit: this.limit,
        remaining: 0,
        reset: Math.ceil(info.resetAt / 1000)
      };
    }

    return {
      success: true,
      limit: this.limit,
      remaining: this.limit - info.count,
      reset: Math.ceil(info.resetAt / 1000)
    };
  }

  private cleanup() {
    const now = Date.now();
    for (const [key, info] of this.store.entries()) {
      if (now > info.resetAt) {
        this.store.delete(key);
      }
    }
    logger.debug(`Rate limiter cleanup completed. Active keys: ${this.store.size}`);
  }

  // Call this when shutting down the application
  destroy() {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
  }
}

// Create a singleton instance
export const rateLimiter = new RateLimiter(); 