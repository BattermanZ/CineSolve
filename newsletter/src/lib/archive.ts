import { logger } from './logger';

// Load environment variables with fallback values
const CINESOLVE_WATCH_URL = process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;

// Log environment variables on module load (server-side only)
if (typeof window === 'undefined') {
  logger.info('Environment variables loaded', {
    hasWatchUrl: !!CINESOLVE_WATCH_URL,
    hasApiKey: !!NEWSLETTER_API_KEY
  });
}

interface Newsletter {
  id: string;
  title: string;
  html: string;
  sentAt: string;
  createdAt: string;
  canonicalUrl?: string;
}

interface NewsletterPagination {
  total: number;
  pages: number;
  current: number;
  limit: number;
}

export async function fetchNewsletters(
  page = 1
): Promise<{ newsletters: Newsletter[]; pagination: NewsletterPagination }> {
  if (!CINESOLVE_WATCH_URL) {
    throw new Error('CINESOLVE_WATCH_URL is not set');
  }

  if (!NEWSLETTER_API_KEY) {
    throw new Error('NEWSLETTER_API_KEY is not set');
  }

  const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters?page=${page}`, {
    headers: {
      'x-api-key': NEWSLETTER_API_KEY
    }
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Failed to fetch newsletters: ${response.status} ${response.statusText}. ${errorText}`);
  }

  const data = await response.json();
  if (!data.newsletters || !Array.isArray(data.newsletters)) {
    throw new Error('Invalid response format: missing newsletters array');
  }

  return {
    newsletters: data.newsletters,
    pagination: {
      total: data.pagination?.total ?? data.newsletters.length,
      pages: data.pagination?.pages ?? 1,
      current: data.pagination?.current ?? page,
      limit: data.pagination?.limit ?? 10,
    },
  };
}

export async function archiveNewsletter(html: string, title: string): Promise<{ id: string; canonicalUrl?: string }>
{
  try {
    logger.info('Archiving newsletter', { title });

    if (!CINESOLVE_WATCH_URL) {
      throw new Error('CINESOLVE_WATCH_URL is not set');
    }

    if (!NEWSLETTER_API_KEY) {
      throw new Error('NEWSLETTER_API_KEY is not set');
    }

    const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': NEWSLETTER_API_KEY
      },
      body: JSON.stringify({ 
        html, 
        title,
        sentAt: new Date().toISOString() 
      })
    });

    if (!response.ok) {
      const error = await response.text();
      logger.error('Failed to archive newsletter', {
        status: response.status,
        statusText: response.statusText,
        error
      });
      throw new Error(`Failed to archive newsletter: ${error}`);
    }

    const data: Newsletter = await response.json();
    logger.info('Newsletter archived successfully', { id: data.id, title });
    return { id: data.id, canonicalUrl: data.canonicalUrl };
  } catch (error) {
    logger.error('Error archiving newsletter', {
      error: error instanceof Error ? error.message : error,
      stack: error instanceof Error ? error.stack : undefined
    });
    throw error;
  }
}

export async function deleteNewsletter(id: string): Promise<void> {
  try {
    if (!CINESOLVE_WATCH_URL) {
      throw new Error('CINESOLVE_WATCH_URL is not set');
    }

    if (!NEWSLETTER_API_KEY) {
      throw new Error('Newsletter API key is not set');
    }

    logger.info('Attempting to delete newsletter', { 
      id,
      url: `${CINESOLVE_WATCH_URL}/api/newsletters/${id}`,
      hasApiKey: !!NEWSLETTER_API_KEY
    });

    const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters/${id}`, {
      method: 'DELETE',
      headers: {
        'x-api-key': NEWSLETTER_API_KEY,
      },
    });

    const responseText = await response.text();
    let responseData;
    try {
      responseData = JSON.parse(responseText);
    } catch {
      responseData = { error: responseText };
    }

    if (!response.ok) {
      logger.error('Failed to delete newsletter', {
        status: response.status,
        statusText: response.statusText,
        response: responseData
      });
      throw new Error(responseData.error || 'Failed to delete newsletter');
    }

    if (!responseData.success) {
      throw new Error('Failed to delete newsletter: Operation did not complete successfully');
    }

    logger.info('Newsletter deleted successfully', { id });
  } catch (error) {
    logger.error('Error in deleteNewsletter:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
      id
    });
    throw error;
  }
} 
