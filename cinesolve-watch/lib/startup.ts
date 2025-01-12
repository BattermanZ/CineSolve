import { prisma } from './db';
import { logger } from './logger';

export async function ensureApiKey() {
  const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;
  
  if (!NEWSLETTER_API_KEY) {
    logger.error('NEWSLETTER_API_KEY environment variable is not set');
    throw new Error('NEWSLETTER_API_KEY environment variable is not set');
  }

  try {
    // Check if the API key already exists
    const existingKey = await prisma.apiKey.findUnique({
      where: { key: NEWSLETTER_API_KEY }
    });

    if (!existingKey) {
      // Create the API key if it doesn't exist
      await prisma.apiKey.create({
        data: {
          key: NEWSLETTER_API_KEY,
          name: 'newsletter-app',
          isActive: true
        }
      });
      logger.info('Created newsletter API key in database');
    } else {
      // Ensure the key is active
      if (!existingKey.isActive) {
        await prisma.apiKey.update({
          where: { id: existingKey.id },
          data: { isActive: true }
        });
        logger.info('Activated existing newsletter API key');
      }
    }
  } catch (error) {
    logger.error('Failed to ensure API key exists:', { error });
    throw error;
  }
} 