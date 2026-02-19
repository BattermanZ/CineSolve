import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';
import { withRouteContext } from '@/lib/route-context';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withRouteContext(request, async () => {
    const { id } = await context.params;

    try {
      const newsletter = await prisma.newsletter.findUnique({
        where: { id },
      });

      if (!newsletter) {
        return NextResponse.json({ error: 'Newsletter not found' }, { status: 404 });
      }

      return NextResponse.json(newsletter);
    } catch (error) {
      logger.error('Failed to fetch newsletter:', { error, id });
      return NextResponse.json({ error: 'Failed to fetch newsletter' }, { status: 500 });
    }
  });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return withRouteContext(request, async () => {
    const { id } = await context.params;

    logger.info('Delete newsletter request received', { id });

    // Validate API key
    const authError = await validateApiKey(request);
    if (authError) {
      logger.error('API key validation failed', { id });
      return authError;
    }

    try {
      if (!id) {
        return NextResponse.json({ error: 'Newsletter ID is required' }, { status: 400 });
      }

      // Check if newsletter exists before trying to delete
      const newsletter = await prisma.newsletter.findUnique({
        where: { id },
      });

      if (!newsletter) {
        logger.warn('Attempted to delete non-existent newsletter', { id });
        return NextResponse.json({ error: 'Newsletter not found' }, { status: 404 });
      }

      await prisma.newsletter.delete({
        where: { id },
      });

      logger.info('Newsletter deleted successfully', { id });
      return NextResponse.json({ success: true });
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      logger.error('Failed to delete newsletter:', {
        error: errorMessage,
        id,
        stack: error instanceof Error ? error.stack : undefined,
      });
      return NextResponse.json(
        { error: `Failed to delete newsletter: ${errorMessage}` },
        { status: 500 }
      );
    }
  });
} 
