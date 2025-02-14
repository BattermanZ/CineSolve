import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';

// Helper function to add CORS headers
function corsResponse(response: NextResponse) {
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, x-api-key');
  return response;
}

// Handle OPTIONS request for CORS preflight
export async function OPTIONS() {
  const response = new NextResponse(null, { status: 204 });
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, x-api-key');
  return response;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Properly await the params object
  const { id } = await params;

  try {
    const newsletter = await prisma.newsletter.findUnique({
      where: { id }
    });

    if (!newsletter) {
      return corsResponse(NextResponse.json(
        { error: 'Newsletter not found' },
        { status: 404 }
      ));
    }

    return corsResponse(NextResponse.json(newsletter));
  } catch (error) {
    logger.error('Failed to fetch newsletter:', { error, id });
    return corsResponse(NextResponse.json(
      { error: 'Failed to fetch newsletter' },
      { status: 500 }
    ));
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Properly await the params object
  const { id } = await params;

  // Log incoming request details
  logger.info('Delete newsletter request received', { 
    id,
    headers: Object.fromEntries(request.headers),
  });

  // Validate API key
  const authError = await validateApiKey(request);
  if (authError) {
    logger.error('API key validation failed', { id });
    return corsResponse(authError);
  }

  try {
    if (!id) {
      return corsResponse(NextResponse.json(
        { error: 'Newsletter ID is required' },
        { status: 400 }
      ));
    }

    // Check if newsletter exists before trying to delete
    const newsletter = await prisma.newsletter.findUnique({
      where: { id }
    });

    if (!newsletter) {
      logger.warn('Attempted to delete non-existent newsletter', { id });
      return corsResponse(NextResponse.json(
        { error: 'Newsletter not found' },
        { status: 404 }
      ));
    }

    await prisma.newsletter.delete({
      where: { id }
    });

    logger.info('Newsletter deleted successfully', { id });
    return corsResponse(NextResponse.json({ success: true }));
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    logger.error('Failed to delete newsletter:', { 
      error: errorMessage,
      id,
      stack: error instanceof Error ? error.stack : undefined
    });
    return corsResponse(NextResponse.json(
      { error: `Failed to delete newsletter: ${errorMessage}` },
      { status: 500 }
    ));
  }
} 