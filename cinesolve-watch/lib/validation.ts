import { z } from 'zod';
import { logger } from './logger';

// IMDB ID format: tt followed by 7-8 digits
export const imdbIdSchema = z.string().regex(/^tt\d{7,8}$/, {
  message: 'Invalid IMDB ID format. Must start with "tt" followed by 7-8 digits.',
});

export const validateImdbId = (imdbId: string): boolean => {
  try {
    imdbIdSchema.parse(imdbId);
    return true;
  } catch (error) {
    logger.warn('Invalid IMDB ID format:', { imdbId, error });
    return false;
  }
};

// Newsletter schema
export const newsletterSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  html: z.string().min(1, 'HTML content is required'),
  sentAt: z.string().datetime('Invalid date format'),
});

// API key schema
export const apiKeySchema = z.object({
  key: z.string().min(32, 'API key must be at least 32 characters'),
  name: z.string().min(1, 'Name is required'),
}); 