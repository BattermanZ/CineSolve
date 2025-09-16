import { logger } from './logger';

interface RateLimitState {
  lastRequestTime: number;
  requestCount: number;
  resetTime: number;
}

const RATE_LIMIT = {
  requestsPerMinute: 30, // Movie of the Night API limit
  windowMs: 60 * 1000, // 1 minute in milliseconds
};

const rateLimitState: RateLimitState = {
  lastRequestTime: 0,
  requestCount: 0,
  resetTime: 0,
};

export async function checkRateLimit(): Promise<boolean> {
  const now = Date.now();

  // Reset counter if window has passed
  if (now > rateLimitState.resetTime) {
    rateLimitState.requestCount = 0;
    rateLimitState.resetTime = now + RATE_LIMIT.windowMs;
  }

  // Check if we've hit the rate limit
  if (rateLimitState.requestCount >= RATE_LIMIT.requestsPerMinute) {
    const waitTime = rateLimitState.resetTime - now;
    logger.warn('Rate limit reached, waiting...', { waitTimeMs: waitTime });
    await new Promise(resolve => setTimeout(resolve, waitTime));
    rateLimitState.requestCount = 0;
    rateLimitState.resetTime = Date.now() + RATE_LIMIT.windowMs;
  }

  // Update state
  rateLimitState.lastRequestTime = now;
  rateLimitState.requestCount++;

  return true;
}

interface ApiErrorResponse {
  status?: number;
  data?: unknown;
  headers?: Record<string, unknown>;
}

interface ApiError {
  response?: ApiErrorResponse;
  message?: string;
  imdbId?: string;
}

function extractMessage(error: ApiError): string {
  const data = error.response?.data;
  if (data && typeof data === 'object' && 'message' in data) {
    const msg = (data as { message?: string }).message;
    if (msg) {
      return msg;
    }
  }
  return error.message ?? 'Unknown error';
}

export function handleApiError(error: unknown): never {
  const apiError = (error ?? {}) as ApiError;
  const status = apiError.response?.status;
  const message = extractMessage(apiError);
  const data = apiError.response?.data;

  switch (status) {
    case 429:
      logger.error('Rate limit exceeded for Movie of the Night API', {
        error: message,
        status,
        headers: apiError.response?.headers,
        data,
      });
      throw new Error('Rate limit exceeded. Please try again in a few minutes.');
    
    case 401:
      logger.error('Authentication failed for Movie of the Night API', {
        error: message,
        status,
        data,
      });
      throw new Error('API authentication failed. Please check your API key.');
    
    case 403:
      logger.error('Access forbidden for Movie of the Night API', {
        error: message,
        status,
        data,
      });
      throw new Error('Access forbidden. Please check your API permissions.');
    
    case 404:
      logger.error('Resource not found in Movie of the Night API', {
        error: message,
        status,
        data,
        imdbId: apiError.imdbId,
      });
      throw new Error('Movie not found. Please check the IMDB ID and try again.');
    
    default:
      logger.error('Movie of the Night API error:', {
        error: message,
        status,
        data,
        imdbId: apiError.imdbId,
      });
      throw new Error('Failed to fetch streaming information. Please try again later.');
  }
}
