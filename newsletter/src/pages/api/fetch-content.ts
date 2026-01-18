import { NextApiRequest, NextApiResponse } from 'next';
import { getDatabaseProperties } from '@/lib/notion';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Disable caching for this API route
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  
  if (req.method !== 'POST') {
    logger.warn('Invalid method called on fetch-content endpoint', { method: req.method });
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!requireInternalAccess(req, res)) {
    return;
  }

  try {
    logger.info('Starting content fetch process');
    const { fromDate, toDate } = req.body;
    
    // If no fromDate is provided, fetch all movies
    if (!fromDate) {
      logger.info('No date range provided, fetching all movies');
      const data = await getDatabaseProperties();
      logger.info('Content fetched successfully', { 
        totalMovies: data.movies.length,
        cinema: data.categories?.cinema.length,
        movies: data.categories?.movies.length,
        tvShows: data.categories?.tvShows.length
      });
      return res.status(200).json(data);
    }

    logger.info('Fetching content from Notion with date range', { fromDate, toDate });
    const data = await getDatabaseProperties(fromDate, toDate);
    logger.info('Content fetched successfully', { 
      totalMovies: data.movies.length,
      cinema: data.categories?.cinema.length,
      movies: data.categories?.movies.length,
      tvShows: data.categories?.tvShows.length
    });
    
    return res.status(200).json(data);
  } catch (error) {
    logger.error('Failed to fetch content', { error });
    return res.status(500).json({ error: 'Failed to fetch content' });
  }
} 
