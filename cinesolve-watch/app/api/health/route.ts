import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export async function GET() {
  try {
    const NEWSLETTER_API_KEY = process.env.NEWSLETTER_API_KEY;
    if (!NEWSLETTER_API_KEY) {
      logger.error('NEWSLETTER_API_KEY environment variable is not set');
      return NextResponse.json(
        { status: 'error', message: 'API key not configured' },
        { status: 500 }
      );
    }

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
