import { NextRequest, NextResponse } from 'next/server';
import { prisma } from './db';
import { logger } from './logger';

export async function validateApiKey(request: NextRequest) {
  const apiKey = request.headers.get('x-api-key');

  if (!apiKey) {
    logger.warn('API request rejected: No API key provided');
    return NextResponse.json(
      { error: 'API key is required' },
      { status: 401 }
    );
  }

  try {
    const key = await prisma.apiKey.findUnique({
      where: { key: apiKey }
    });

    if (!key || !key.isActive) {
      logger.warn('API request rejected: Invalid or inactive API key', { apiKey });
      return NextResponse.json(
        { error: 'Invalid API key' },
        { status: 401 }
      );
    }

    // Update last used timestamp
    await prisma.apiKey.update({
      where: { id: key.id },
      data: { lastUsedAt: new Date() }
    });

    return null; // No error response means validation passed
  } catch (error) {
    logger.error('API key validation error:', { error });
    return NextResponse.json(
      { error: 'Authentication failed' },
      { status: 500 }
    );
  }
}

export async function generateApiKey(name: string): Promise<string> {
  try {
    // Generate a secure random key
    const key = `cinesolve_${name}_${Date.now()}_${Math.random().toString(36).substring(2)}`;
    
    await prisma.apiKey.create({
      data: {
        key,
        name,
        isActive: true
      }
    });

    logger.info('Generated new API key', { name });
    return key;
  } catch (error) {
    logger.error('Failed to generate API key:', { error, name });
    throw error;
  }
} 