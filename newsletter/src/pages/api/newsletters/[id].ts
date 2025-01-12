import { NextApiRequest, NextApiResponse } from 'next';
import { deleteNewsletter } from '@/lib/archive';
import { logger } from '@/lib/logger';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'DELETE') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { id } = req.query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'Newsletter ID is required' });
  }

  try {
    logger.info('Deleting newsletter from archive', { id });
    await deleteNewsletter(id);
    logger.info('Newsletter deleted successfully', { id });
    return res.status(200).json({ success: true });
  } catch (error) {
    logger.error('Failed to delete newsletter:', { error, id });
    return res.status(500).json({ error: 'Failed to delete newsletter' });
  }
} 