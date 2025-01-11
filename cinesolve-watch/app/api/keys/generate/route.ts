import { NextRequest, NextResponse } from 'next/server';
import { generateApiKey } from '@/lib/auth';
import { logger } from '@/lib/logger';

// This endpoint should only be called during setup/deployment
export async function POST(request: NextRequest) {
  // Basic security check - require a setup token
  const setupToken = process.env.SETUP_TOKEN;
  const providedToken = request.headers.get('x-setup-token');

  if (!setupToken || providedToken !== setupToken) {
    logger.warn('Unauthorized attempt to generate API key');
    return NextResponse.json(
      { error: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const { name } = await request.json();
    
    if (!name) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const key = await generateApiKey(name);
    return NextResponse.json({ key });
  } catch (error) {
    logger.error('Failed to handle API key generation request:', { error });
    return NextResponse.json(
      { error: 'Failed to generate API key' },
      { status: 500 }
    );
  }
} 