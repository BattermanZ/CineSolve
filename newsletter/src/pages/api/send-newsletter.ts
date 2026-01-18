import { NextApiRequest, NextApiResponse } from 'next';
import { logger } from '@/lib/logger';
import { generateHtml, prependOnlineBanner } from '@/lib/template';
import { sendNewsletter } from '@/lib/listmonk';
import { archiveNewsletter, deleteNewsletter } from '@/lib/archive';
import { NotionMovie } from '@/types/notion';
import { requireInternalAccess } from '@/lib/internal-auth';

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

  try {
    if (!requireInternalAccess(req, res)) {
      return;
    }

    const { introduction, movies, subject } = req.body as NotionData;

    // Validate required fields
    if (!movies || !Array.isArray(movies)) {
      return res.status(400).json({ error: 'Movies array is required' });
    }

    if (!subject) {
      return res.status(400).json({ error: 'Subject is required' });
    }

    // Generate HTML content
    const htmlContent = generateHtml(introduction || '', movies);

    // Check if this is a preview request
    if (req.headers['preview-only'] === 'true') {
      logger.info('Preview requested, returning HTML content');
      return res.json({ html: prependOnlineBanner(htmlContent), subject });
    }

    // Archive newsletter first to obtain the canonical URL
    logger.info('Archiving newsletter');
    const { id: newsletterId, canonicalUrl } = await archiveNewsletter(htmlContent, subject);
    logger.info('Newsletter archived successfully', { newsletterId, canonicalUrl });

    const emailHtml = prependOnlineBanner(htmlContent, canonicalUrl);

    try {
      logger.info('Sending newsletter');
      const campaignId = await sendNewsletter(subject, emailHtml);
      logger.info('Newsletter sent successfully', { newsletterId, canonicalUrl });

      return res.status(200).json({ 
        success: true, 
        message: `Newsletter sent successfully! Campaign ID: ${campaignId}`,
        canonicalUrl,
        campaignId
      });
    } catch (error) {
      logger.error('Failed to send newsletter', { error, newsletterId });

      if (newsletterId) {
        try {
          await deleteNewsletter(newsletterId);
          logger.info('Rolled back archived newsletter after send failure', { newsletterId });
        } catch (cleanupError) {
          logger.error('Failed to rollback archived newsletter', { newsletterId, cleanupError });
        }
      }

      throw error;
    }
  } catch (error) {
    logger.error('Error handling newsletter request:', { error });
    return res.status(500).json({ error: 'Failed to process newsletter' });
  }
}
