import { NextApiRequest, NextApiResponse } from 'next';
import { generateNewsletterData } from '@/lib/notion';
import { generateHtml } from '@/lib/template';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    const startedAt = Date.now();
    try {
      if (!requireInternalAccess(req, res)) {
        return;
      }

      logger.info('Preview page requested');
      const data = await generateNewsletterData();
      const html = generateHtml('', data.movies);
      
      logger.info('Preview page generated', { durationMs: Date.now() - startedAt });
      res.setHeader('Content-Type', 'text/html');
      res.status(200).send(html);
    } catch (error) {
      logger.error('Preview generation failed', { error, durationMs: Date.now() - startedAt });
      res.status(500).json({ error: 'Failed to generate preview' });
    }
  });
} 
