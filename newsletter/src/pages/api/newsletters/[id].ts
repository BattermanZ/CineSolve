import { NextApiRequest, NextApiResponse } from 'next';
import { deleteNewsletter } from '@/lib/archive';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';
import { withRequestContext } from '@/lib/request-context';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  return withRequestContext(req, res, async () => {
    const startedAt = Date.now();

    if (!requireInternalAccess(req, res)) {
      return;
    }

    const { id } = req.query;

    if (!id || typeof id !== 'string') {
      res.status(400).json({ error: 'Newsletter ID is required' });
      return;
    }

    try {
      logger.info('Delete requested', { id });
      await deleteNewsletter(id);
      logger.info('Delete succeeded', { id, durationMs: Date.now() - startedAt });
      res.status(200).json({ success: true });
    } catch (error) {
      logger.error('Delete failed', { error, id, durationMs: Date.now() - startedAt });
      res.status(500).json({ 
        error: error instanceof Error ? error.message : 'Failed to delete newsletter' 
      });
    }
  });
} 
