import { logger } from './logger';

const CINESOLVE_WATCH_URL = process.env.CINESOLVE_WATCH_URL || 'http://localhost:2356';
const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;

export async function archiveNewsletter(html: string, title: string) {
  if (!NEWSLETTER_API_KEY) {
    logger.error('Newsletter API key not configured');
    throw new Error('Newsletter API key not configured');
  }

  try {
    const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': NEWSLETTER_API_KEY
      },
      body: JSON.stringify({ html, title })
    });

    if (!response.ok) {
      const error = await response.json();
      logger.error('Failed to archive newsletter:', error);
      throw new Error('Failed to archive newsletter');
    }

    const { id } = await response.json();
    logger.info('Newsletter archived successfully', { id, title });
    return id;
  } catch (error) {
    logger.error('Error archiving newsletter:', { error });
    throw error;
  }
}

export async function deleteNewsletter(id: string) {
  if (!NEWSLETTER_API_KEY) {
    logger.error('Newsletter API key not configured');
    throw new Error('Newsletter API key not configured');
  }

  try {
    const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': NEWSLETTER_API_KEY
      },
      body: JSON.stringify({ id })
    });

    if (!response.ok) {
      const error = await response.json();
      logger.error('Failed to delete newsletter:', error);
      throw new Error('Failed to delete newsletter');
    }

    logger.info('Newsletter deleted successfully', { id });
  } catch (error) {
    logger.error('Error deleting newsletter:', { error });
    throw error;
  }
} 