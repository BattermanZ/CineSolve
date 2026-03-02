import { prisma } from './db';
import { logger } from './logger';
import { hashApiKey } from './api-key';

export async function ensureApiKey() {
  const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;
  
  if (!NEWSLETTER_API_KEY) {
    logger.error('NEWSLETTER_API_KEY environment variable is not set');
    throw new Error('NEWSLETTER_API_KEY environment variable is not set');
  }

  try {
    const keyHash = hashApiKey(NEWSLETTER_API_KEY);
    const existingKey = await prisma.apiKey.findFirst({
      where: {
        name: 'newsletter-app',
        OR: [{ keyHash }, { key: NEWSLETTER_API_KEY }],
      },
    });

    if (!existingKey) {
      await prisma.apiKey.create({
        data: {
          key: null,
          keyHash,
          keyPrefix: null,
          name: 'newsletter-app',
          isActive: true,
        },
      });
      logger.info('Created hashed newsletter API key in database');
      await prisma.apiKey.updateMany({
        where: {
          name: 'newsletter-app',
          isActive: true,
          NOT: { keyHash },
        },
        data: { isActive: false },
      });
    } else {
      await prisma.apiKey.update({
        where: { id: existingKey.id },
        data: {
          isActive: true,
          keyHash,
          keyPrefix: null,
          key: null,
        },
      });
      await prisma.apiKey.updateMany({
        where: {
          name: 'newsletter-app',
          isActive: true,
          NOT: { id: existingKey.id },
        },
        data: { isActive: false },
      });
      logger.info('Ensured newsletter API key is active in hash-only storage');
    }
  } catch (error) {
    logger.error('Failed to ensure API key exists:', { error });
    throw error;
  }
} 
