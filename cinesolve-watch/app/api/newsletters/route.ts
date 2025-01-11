import { NextRequest, NextResponse } from 'next/server';
import { validateApiKey } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';

export async function POST(request: NextRequest) {
  // Validate API key
  const authError = await validateApiKey(request);
  if (authError) return authError;

  try {
    const { html, title } = await request.json();

    if (!html || !title) {
      return NextResponse.json(
        { error: 'HTML content and title are required' },
        { status: 400 }
      );
    }

    const newsletter = await prisma.newsletter.create({
      data: {
        html,
        title,
        sentAt: new Date()
      }
    });

    logger.info('Newsletter saved successfully', { title });
    return NextResponse.json({ id: newsletter.id });
  } catch (error) {
    logger.error('Failed to save newsletter:', { error });
    return NextResponse.json(
      { error: 'Failed to save newsletter' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const page = parseInt(searchParams.get('page') || '1');
  const limit = parseInt(searchParams.get('limit') || '10');

  try {
    const [newsletters, total] = await Promise.all([
      prisma.newsletter.findMany({
        select: {
          id: true,
          title: true,
          sentAt: true,
          createdAt: true
        },
        orderBy: { sentAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      }),
      prisma.newsletter.count()
    ]);

    return NextResponse.json({
      newsletters,
      pagination: {
        total,
        pages: Math.ceil(total / limit),
        current: page,
        limit
      }
    });
  } catch (error) {
    logger.error('Failed to fetch newsletters:', { error });
    return NextResponse.json(
      { error: 'Failed to fetch newsletters' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  // Validate API key
  const authError = await validateApiKey(request);
  if (authError) return authError;

  try {
    const { id } = await request.json();

    if (!id) {
      return NextResponse.json(
        { error: 'Newsletter ID is required' },
        { status: 400 }
      );
    }

    await prisma.newsletter.delete({
      where: { id }
    });

    logger.info('Newsletter deleted successfully', { id });
    return NextResponse.json({ success: true });
  } catch (error) {
    logger.error('Failed to delete newsletter:', { error });
    return NextResponse.json(
      { error: 'Failed to delete newsletter' },
      { status: 500 }
    );
  }
} 