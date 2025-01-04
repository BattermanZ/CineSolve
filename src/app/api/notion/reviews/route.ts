import { NextResponse } from 'next/server';
import { getRecentMovieReviews } from '@/lib/notion';

export async function GET() {
  try {
    const reviews = await getRecentMovieReviews();
    return NextResponse.json({ reviews });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch reviews' },
      { status: 500 }
    );
  }
} 