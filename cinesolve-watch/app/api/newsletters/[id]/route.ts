import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';

// Helper function to add CORS headers
function corsResponse(response: NextResponse) {
  response.headers.set('Access-Control-Allow-Origin', '*');
  response.headers.set('Access-Control-Allow-Methods', 'GET, DELETE, OPTIONS');
  response.headers.set('Access-Control-Allow-Headers', 'Content-Type, X-API-Key');
  return response;
}

// Handle OPTIONS request for CORS preflight
export async function OPTIONS() {
  return corsResponse(new NextResponse(null, { status: 204 }));
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const newsletter = await prisma.newsletter.findUnique({
      where: { id: params.id }
    });

    if (!newsletter) {
      return corsResponse(NextResponse.json(
        { error: 'Newsletter not found' },
        { status: 404 }
      ));
    }

    return corsResponse(NextResponse.json(newsletter));
  } catch (error) {
    logger.error('Failed to fetch newsletter:', { error, id: params.id });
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
  // Validate API key
  const authError = await validateApiKey(request);
  if (authError) return corsResponse(authError);

  try {
    const { id } = params;

    if (!id) {
      return corsResponse(NextResponse.json(
        { error: 'Newsletter ID is required' },
        { status: 400 }
      ));
    }

    await prisma.newsletter.delete({
      where: { id }
    });

    logger.info('Newsletter deleted successfully', { id });
    return corsResponse(NextResponse.json({ success: true }));
  } catch (error) {
    logger.error('Failed to delete newsletter:', { error, id: params.id });
    return corsResponse(NextResponse.json(
      { error: 'Failed to delete newsletter' },
      { status: 500 }
    ));
  }
} 