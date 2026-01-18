import { NextApiRequest, NextApiResponse } from 'next';
import { deleteNewsletter } from '@/lib/archive';
import { logger } from '@/lib/logger';
import { requireInternalAccess } from '@/lib/internal-auth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!requireInternalAccess(req, res)) {
    return;
  }

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Newsletter ID is required' });
  }

  try {
    logger.info('Handling delete request', { id });
    await deleteNewsletter(id);
    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Failed to delete newsletter:', { error, id });
    return res.status(500).json({ 
      error: error instanceof Error ? error.message : 'Failed to delete newsletter' 
    });
  }
} 
