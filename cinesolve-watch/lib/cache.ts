import { prisma } from './db';
import { logger } from './logger';

const CACHE_DURATION_DAYS = 30;

export async function getCachedStreamingInfo<T>(imdbId: string): Promise<T | null> {
  try {
    const cached = await prisma.streamingCache.findUnique({
      where: { imdbId },
    });

    if (!cached) {
      return null;
    }

    // Check if cache is expired
    if (new Date() > cached.expiresAt) {
      // Delete expired cache
      await prisma.streamingCache.delete({
        where: { id: cached.id },
      });
      return null;
    }

    return JSON.parse(cached.data) as T;
  } catch (error) {
    logger.error('Failed to get cached streaming info:', { error, imdbId });
    return null;
  }
}

export async function cacheStreamingInfo<T>(imdbId: string, data: T) {
  try {
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + CACHE_DURATION_DAYS);

    await prisma.streamingCache.upsert({
      where: { imdbId },
      update: {
        data: JSON.stringify(data),
        expiresAt,
        fetchedAt: new Date(),
      },
      create: {
        imdbId,
        data: JSON.stringify(data),
        expiresAt,
      },
    });

    logger.info('Cached streaming info', { imdbId });
  } catch (error) {
    logger.error('Failed to cache streaming info:', { error, imdbId });
  }
}

// Cleanup expired cache entries
export async function cleanupExpiredCache() {
  try {
    const deleted = await prisma.streamingCache.deleteMany({
      where: {
        expiresAt: {
          lt: new Date(),
        },
      },
    });

    if (deleted.count > 0) {
      logger.info('Cleaned up expired cache entries', { count: deleted.count });
    }
  } catch (error) {
    logger.error('Failed to cleanup expired cache:', { error });
  }
} 
