import { NextApiRequest, NextApiResponse } from 'next';
import { logger } from '@/lib/logger';
import { generateHtml } from '@/lib/template';
import { sendNewsletter } from '@/lib/listmonk';
import { archiveNewsletter } from '@/lib/archive';

interface NotionData {
  introduction?: string;
  movies: Array<{
    title: string;
    [key: string]: any;
  }>;
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { introduction, movies } = req.body as NotionData;

    // Validate required fields
    if (!movies || !Array.isArray(movies)) {
      return res.status(400).json({ error: 'Movies array is required' });
    }

    // Generate HTML content
    const htmlContent = generateHtml(introduction || '', movies);

    // Generate subject line based on number of movies
    const subject = movies.length === 1
      ? `${movies[0].title} - CineSolve Review`
      : `${movies.length} New Reviews - CineSolve Newsletter`;

    // Check if this is a preview request
    if (req.headers['preview-only'] === 'true') {
      logger.info('Preview requested, returning HTML content');
      return res.json({ html: htmlContent, subject });
    }

    // Send newsletter
    logger.info('Sending newsletter');
    const campaignId = await sendNewsletter(subject, htmlContent);
    logger.info('Newsletter sent successfully');

    // Archive newsletter
    logger.info('Archiving newsletter');
    await archiveNewsletter(htmlContent, subject);
    logger.info('Newsletter archived successfully');

    return res.status(200).json({ 
      success: true, 
      message: `Newsletter sent successfully! Campaign ID: ${campaignId}` 
    });
  } catch (error) {
    logger.error('Error handling newsletter request:', { error });
    return res.status(500).json({ error: 'Failed to process newsletter' });
  }
} 