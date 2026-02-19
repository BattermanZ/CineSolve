import 'server-only';

import type { NextRequest } from 'next/server';
import { logger } from './logger';
import { getOrCreateRequestId, withRequestContext } from './request-context';

export async function withRouteContext(
  request: NextRequest,
  handler: () => Promise<Response>
): Promise<Response> {
  const requestId = getOrCreateRequestId(request);
  const start = Date.now();

  return withRequestContext(requestId, async () => {
    try {
      const response = await handler();
      response.headers.set('x-request-id', requestId);

      logger.info('API request completed', {
        method: request.method,
        path: request.nextUrl.pathname,
        status: response.status,
        durationMs: Date.now() - start,
      });

      return response;
    } catch (error) {
      logger.error('API request failed', {
        method: request.method,
        path: request.nextUrl.pathname,
        durationMs: Date.now() - start,
        error,
      });
      throw error;
    }
  });
}

