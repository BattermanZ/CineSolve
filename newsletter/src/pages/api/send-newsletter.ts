import { NextApiRequest, NextApiResponse } from 'next';
import { logger } from '@/lib/logger';
import { generateHtml, prependOnlineBanner } from '@/lib/template';
import { sendNewsletter } from '@/lib/listmonk';
import { archiveNewsletter, deleteNewsletter } from '@/lib/archive';
import { NotionMovie } from '@/types/notion';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';

interface NotionData {
  introduction?: string;
  movies: NotionMovie[];
  subject?: string;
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

      const { introduction, movies, subject } = req.body as NotionData;

      if (!movies || !Array.isArray(movies)) {
        res.status(400).json({ error: 'Movies array is required' });
        return;
      }

      if (!subject) {
        res.status(400).json({ error: 'Subject is required' });
        return;
      }

      logger.info('Newsletter request received', { previewOnly: req.headers['preview-only'] === 'true' });

      const genStart = Date.now();
      const htmlContent = generateHtml(introduction || '', movies);
      const htmlDurationMs = Date.now() - genStart;

      if (req.headers['preview-only'] === 'true') {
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
