import { NextApiRequest, NextApiResponse } from 'next';
import { logger } from '@/lib/logger';
import { generateHtml, prependOnlineBanner } from '@/lib/template';
import { sendNewsletter } from '@/lib/listmonk';
import { archiveNewsletter, deleteNewsletter } from '@/lib/archive';
import { NotionMovie } from '@/types/notion';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';
import { consumeRateLimit } from '@/lib/rate-limit';

interface NotionData {
  introduction?: string;
  movies: NotionMovie[];
  subject?: string;
}

function getHeaderValue(req: NextApiRequest, name: string): string | null {
  const target = name.toLowerCase();
  for (const [key, raw] of Object.entries(req.headers ?? {})) {
    if (key.toLowerCase() !== target) continue;
    return Array.isArray(raw) ? (raw[0] ?? null) : (raw ?? null);
  }
  return null;
}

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

async function deleteCurrentDraft(): Promise<void> {
  const response = await fetch(`${getWatchBaseUrl()}/api/draft`, {
    method: 'DELETE',
    headers: {
      'x-api-key': getApiKey(),
    },
  });

  if (response.ok || response.status === 404) return;
  const errorText = await response.text();
  throw new Error(`Failed to delete draft: ${response.status} ${response.statusText}. ${errorText}`);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    const startedAt = Date.now();

    try {
      if (!requireInternalAccess(req, res)) {
        return;
      }
      if (!consumeRateLimit(req, res, 'api-send-newsletter', { windowMs: 60_000, max: 6 })) {
        return;
      }

      const { introduction, movies, subject } = req.body as NotionData;

      if (!movies || !Array.isArray(movies)) {
        res.status(400).json({ error: 'Movies array is required' });
        return;
      }

      if (!subject) {
        res.status(400).json({ error: 'Subject is required' });
        return;
      }

      const previewOnly = getHeaderValue(req, 'preview-only') === 'true';
      logger.info('Newsletter request received', { previewOnly });

      const genStart = Date.now();
      const htmlContent = generateHtml(introduction || '', movies);
      const htmlDurationMs = Date.now() - genStart;

      if (previewOnly) {
        logger.info('Preview generated', { durationMs: Date.now() - startedAt, htmlDurationMs });
        res.json({ html: prependOnlineBanner(htmlContent), subject });
        return;
      }

      const archiveStart = Date.now();
      logger.info('Archiving newsletter');
      const { id: newsletterId, canonicalUrl } = await archiveNewsletter(htmlContent, subject);
      const archiveDurationMs = Date.now() - archiveStart;
      logger.info('Newsletter archived', { newsletterId, canonicalUrl, archiveDurationMs });

      const emailHtml = prependOnlineBanner(htmlContent, canonicalUrl);

      try {
        const sendStart = Date.now();
        logger.info('Sending newsletter');
        const campaignId = await sendNewsletter(subject, emailHtml);
        const sendDurationMs = Date.now() - sendStart;

        try {
          await deleteCurrentDraft();
          logger.info('Draft deleted after send');
        } catch (draftError) {
          logger.warn('Failed to delete draft after send', { error: draftError });
        }

        logger.info('Newsletter sent', {
          newsletterId,
          campaignId,
          canonicalUrl,
          durationMs: Date.now() - startedAt,
          htmlDurationMs,
          archiveDurationMs,
          sendDurationMs,
        });

        res.status(200).json({ 
          success: true, 
          message: `Newsletter sent successfully! Campaign ID: ${campaignId}`,
          canonicalUrl,
          campaignId
        });
      } catch (error) {
        logger.error('Newsletter send failed', { error, newsletterId });

        if (newsletterId) {
          try {
            await deleteNewsletter(newsletterId);
            logger.info('Rollback succeeded', { newsletterId });
          } catch (cleanupError) {
            logger.error('Rollback failed', { newsletterId, cleanupError });
          }
        }

        throw error;
      }
    } catch (error) {
      logger.error('Newsletter request failed', { error, durationMs: Date.now() - startedAt });
      res.status(500).json({ error: 'Failed to process newsletter' });
    }
  });
}
