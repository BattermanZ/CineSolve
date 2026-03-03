import { NextApiRequest, NextApiResponse } from 'next';
import { getDatabaseProperties } from '@/lib/notion';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Disable caching for this API route
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  
  if (req.method !== 'POST') {
    logger.warn('Invalid method called on fetch-content endpoint', { method: req.method });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    if (!requireInternalAccess(req, res)) {
      return;
    }

    const startedAt = Date.now();

    try {
      logger.info('Fetch content started');
      const { fromDate, toDate } = req.body;

      if (fromDate && (typeof fromDate !== 'string' || !isIsoDate(fromDate))) {
        res.status(400).json({ error: 'fromDate must be in YYYY-MM-DD format' });
        return;
      }

      if (toDate && (typeof toDate !== 'string' || !isIsoDate(toDate))) {
        res.status(400).json({ error: 'toDate must be in YYYY-MM-DD format' });
        return;
      }

      if (fromDate && toDate && new Date(toDate) < new Date(fromDate)) {
        res.status(400).json({ error: 'toDate must be on or after fromDate' });
        return;
      }
      
      // If no fromDate is provided, fetch all movies
      if (!fromDate) {
        logger.info('Fetching all content');
        const data = await getDatabaseProperties();
        logger.info('Fetch content completed', { 
          durationMs: Date.now() - startedAt,
          totalMovies: data.movies.length,
          cinema: data.categories?.cinema.length,
          movies: data.categories?.movies.length,
          tvShows: data.categories?.tvShows.length
        });
        res.status(200).json(data);
        return;
      }

      logger.info('Fetching content by date range', { fromDate, toDate: toDate || null });
      const data = await getDatabaseProperties(fromDate, toDate);
      logger.info('Fetch content completed', { 
        durationMs: Date.now() - startedAt,
        totalMovies: data.movies.length,
        cinema: data.categories?.cinema.length,
        movies: data.categories?.movies.length,
        tvShows: data.categories?.tvShows.length
      });
      
      res.status(200).json(data);
    } catch (error) {
      logger.error('Fetch content failed', { error, durationMs: Date.now() - startedAt });
      res.status(500).json({ error: 'Failed to fetch content' });
    }
  });
} 
