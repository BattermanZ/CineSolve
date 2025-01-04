import { NextResponse } from 'next/server';
import { getDatabaseProperties } from '@/lib/notion';

export async function GET() {
  try {
    const properties = await getDatabaseProperties();
    return NextResponse.json({ properties });
  } catch (error) {
    console.error('API Error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch database schema' },
      { status: 500 }
    );
  }
} 