import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';
import { logger } from '@/lib/logger';
import { validateApiKey } from '@/lib/auth';
import { withRouteContext } from '@/lib/route-context';
import { z } from 'zod';
import { Prisma } from '@prisma/client';

const DRAFT_ID = 'current';

const draftSchema = z.object({
  subject: z.string().min(1),
  introduction: z.string().default(''),
  movies: z.array(z.unknown()),
});

export async function GET(request: NextRequest) {
  return withRouteContext(request, async () => {
    const authError = await validateApiKey(request);
    if (authError) return authError;

    try {
      const draft = await prisma.draftNewsletter.findUnique({
        where: { id: DRAFT_ID },
      });

      if (!draft) {
        return NextResponse.json({ error: 'Draft not found' }, { status: 404 });
      }

      let movies: unknown = [];
      try {
        movies = JSON.parse(draft.movies);
      } catch (error) {
        logger.error('Failed to parse draft movies JSON', { error });
      }

      return NextResponse.json({
        ...draft,
        movies,
      });
    } catch (error) {
      logger.error('Failed to fetch draft', { error });
      return NextResponse.json({ error: 'Failed to fetch draft' }, { status: 500 });
    }
  });
}

export async function PUT(request: NextRequest) {
  return withRouteContext(request, async () => {
    const authError = await validateApiKey(request);
    if (authError) return authError;

    try {
      const body = await request.json();
      const parsed = draftSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: 'Invalid request body', details: parsed.error },
          { status: 400 }
        );
      }

      const draft = await prisma.draftNewsletter.upsert({
        where: { id: DRAFT_ID },
        create: {
          id: DRAFT_ID,
          subject: parsed.data.subject,
          introduction: parsed.data.introduction,
          movies: JSON.stringify(parsed.data.movies),
        },
        update: {
          subject: parsed.data.subject,
          introduction: parsed.data.introduction,
          movies: JSON.stringify(parsed.data.movies),
        },
      });

      logger.info('Draft saved', { id: draft.id });
      return NextResponse.json({
        ...draft,
        movies: parsed.data.movies,
      });
    } catch (error) {
      logger.error('Failed to save draft', { error });
      return NextResponse.json({ error: 'Failed to save draft' }, { status: 500 });
    }
  });
}

export async function DELETE(request: NextRequest) {
  return withRouteContext(request, async () => {
    const authError = await validateApiKey(request);
    if (authError) return authError;

    try {
      await prisma.draftNewsletter.delete({ where: { id: DRAFT_ID } });
      logger.info('Draft deleted', { id: DRAFT_ID });
      return NextResponse.json({ success: true });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return NextResponse.json({ success: true });
      }
      logger.error('Failed to delete draft', { error });
      return NextResponse.json({ error: 'Failed to delete draft' }, { status: 500 });
    }
  });
}
