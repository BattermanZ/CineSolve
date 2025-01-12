import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

async function ensureApiKey() {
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

export async function GET() {
  try {
    // Ensure API key exists
    await ensureApiKey();

    // Check if the newsletter API key exists and is active
    const apiKey = await prisma.apiKey.findFirst({
      where: {
        name: 'newsletter-app',
        isActive: true
      }
    });

    if (!apiKey) {
      logger.error('Newsletter API key not found or inactive');
      return NextResponse.json(
        { 
          status: 'error',
          message: 'Newsletter API key not properly configured'
        },
        { status: 500 }
      );
    }

    // Check database connection by counting newsletters
    const newsletterCount = await prisma.newsletter.count();

    return NextResponse.json({
      status: 'healthy',
      database: 'connected',
      apiKey: 'configured',
      newsletterCount
    });
  } catch (error) {
    logger.error('Health check failed:', { error });
    return NextResponse.json(
      { 
        status: 'error',
        message: 'Health check failed',
        error: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    );
  }
} 