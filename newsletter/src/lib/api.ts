// API client for making secure server-side requests
import { CINESOLVE_WATCH_URL, NEWSLETTER_API_KEY } from './config';

interface NewsletterData {
  title: string;
  html: string;
  sentAt: string;
}

interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    total: number;
    pages: number;
    current: number;
  };
}

export async function createNewsletter(data: NewsletterData) {
  const response = await fetch(`${CINESOLVE_WATCH_URL}/api/newsletters`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${NEWSLETTER_API_KEY}`,
    },
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to create newsletter');
  }

  return response.json();
}

export async function getNewsletters(page = 1): Promise<PaginatedResponse<NewsletterData>> {
  const response = await fetch(
    `${CINESOLVE_WATCH_URL}/api/newsletters?page=${page}`,
    {
      headers: {
        'Authorization': `Bearer ${NEWSLETTER_API_KEY}`,
      },
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch newsletters');
  }

  return response.json();
}

export async function getNewsletter(id: string): Promise<NewsletterData> {
  const response = await fetch(
    `${CINESOLVE_WATCH_URL}/api/newsletters/${id}`,
    {
      headers: {
        'Authorization': `Bearer ${NEWSLETTER_API_KEY}`,
      },
    }
  );

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.message || 'Failed to fetch newsletter');
  }

  return response.json();
} 