import type { NextApiRequest, NextApiResponse } from 'next';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';
import { logger } from '@/lib/logger';
import { consumeRateLimit } from '@/lib/rate-limit';

function getWatchBaseUrl(): string {
  const base = process.env.CINESOLVE_WATCH_URL || process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL;
  if (!base) {
    throw new Error('CINESOLVE_WATCH_URL is not set');
  }
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

function getApiKey(): string {
  const key = process.env.NEWSLETTER_API_KEY;
  if (!key) {
    throw new Error('NEWSLETTER_API_KEY is not set');
  }
  return key;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!['GET', 'PUT', 'DELETE'].includes(req.method || '')) {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    const startedAt = Date.now();

    try {
      if (!requireInternalAccess(req, res)) return;
      if (
        ['PUT', 'DELETE'].includes(req.method || '') &&
        !consumeRateLimit(req, res, 'api-draft-write', { windowMs: 60_000, max: 20 })
      ) {
        return;
      }

      const baseUrl = getWatchBaseUrl();
      const apiKey = getApiKey();

      const url = `${baseUrl}/api/draft`;
      const upstream = await fetch(url, {
        method: req.method,
        headers: {
          'x-api-key': apiKey,
          ...(req.method === 'PUT' ? { 'Content-Type': 'application/json' } : {}),
        },
        body: req.method === 'PUT' ? JSON.stringify(req.body) : undefined,
      });

      const contentType = upstream.headers.get('content-type') || '';
      const responseBody = contentType.includes('application/json')
        ? await upstream.json()
        : await upstream.text();

      if (!upstream.ok) {
        res.status(upstream.status).json(
          typeof responseBody === 'string'
            ? { error: responseBody || 'Upstream error' }
            : responseBody
        );
        return;
      }

      logger.info('Draft proxy success', { method: req.method, durationMs: Date.now() - startedAt });
      res.status(200).json(responseBody);
    } catch (error) {
      logger.error('Draft proxy failed', { error, durationMs: Date.now() - startedAt });
      res.status(500).json({ error: 'Failed to handle draft request' });
    }
  });
}
