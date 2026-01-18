import { NextApiRequest, NextApiResponse } from 'next';
import { generateNewsletterData } from '@/lib/notion';
import { generateHtml } from '@/lib/template';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    if (!requireInternalAccess(req, res)) {
      return;
    }

    logger.info('Generating newsletter preview');
    const data = await generateNewsletterData();
    const html = generateHtml('', data.movies);
    
    // Set content type to HTML and return the preview
    res.setHeader('Content-Type', 'text/html');
    res.status(200).send(html);
  } catch (error) {
    logger.error('Failed to generate preview', { error });
    res.status(500).json({ error: 'Failed to generate preview' });
  }
} 
