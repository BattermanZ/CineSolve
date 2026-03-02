import { NextRequest, NextResponse } from 'next/server';
import { validateApiKey } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { withRouteContext } from '@/lib/route-context';
import { newsletterSchema } from '@/lib/validation';

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

export async function POST(request: NextRequest) {
  return withRouteContext(request, async () => {
    // Validate API key
    const authError = await validateApiKey(request);
    if (authError) return authError;

    try {
      const data = await request.json();

      // Validate request body
      const validationResult = newsletterSchema.safeParse(data);
      if (!validationResult.success) {
        return NextResponse.json(
          { error: 'Invalid request body', details: validationResult.error },
          { status: 400 }
        );
      }

      // Create newsletter
      const newsletter = await prisma.newsletter.create({
        data: validationResult.data,
      });

      const baseUrl =
        process.env.NEXT_PUBLIC_CINESOLVE_WATCH_URL || process.env.CINESOLVE_WATCH_URL || '';
      const normalizedBaseUrl = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
      const canonicalUrl = `${normalizedBaseUrl}/newsletters/${newsletter.id}`;

      logger.info('Newsletter created successfully', { id: newsletter.id });
      return NextResponse.json({
        ...newsletter,
        canonicalUrl,
      });
    } catch (error) {
      logger.error('Failed to create newsletter:', { error });
      return NextResponse.json({ error: 'Failed to create newsletter' }, { status: 500 });
    }
  });
}

export async function GET(request: NextRequest) {
  return withRouteContext(request, async () => {
    const searchParams = request.nextUrl.searchParams;
    const pageRaw = searchParams.get('page');
    const limitRaw = searchParams.get('limit');
    const page = pageRaw ? Number.parseInt(pageRaw, 10) : DEFAULT_PAGE;
    const limit = limitRaw ? Number.parseInt(limitRaw, 10) : DEFAULT_LIMIT;

    if (!Number.isFinite(page) || page < 1 || !Number.isFinite(limit) || limit < 1 || limit > MAX_LIMIT) {
      return NextResponse.json(
        {
          error: 'Invalid pagination parameters',
          details: {
            page: 'must be a positive integer',
            limit: `must be a positive integer <= ${MAX_LIMIT}`,
          },
        },
        { status: 400 }
      );
    }

    try {
      const [newsletters, total] = await Promise.all([
        prisma.newsletter.findMany({
          select: {
            id: true,
            title: true,
            sentAt: true,
            createdAt: true,
          },
          orderBy: { sentAt: 'desc' },
          skip: (page - 1) * limit,
          take: limit,
        }),
        prisma.newsletter.count(),
      ]);

      return NextResponse.json({
        newsletters,
        pagination: {
          total,
          pages: Math.ceil(total / limit),
          current: page,
          limit,
        },
      });
    } catch (error) {
      logger.error('Failed to fetch newsletters:', { error });
      return NextResponse.json({ error: 'Failed to fetch newsletters' }, { status: 500 });
    }
  });
} 
