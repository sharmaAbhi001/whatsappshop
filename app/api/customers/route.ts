import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET() {
  try {
    const preferences = await db.customerPreference.findMany({
      orderBy: { lastInteraction: 'desc' },
    });
    return NextResponse.json({ success: true, customers: preferences });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Failed to fetch customer preferences' }, { status: 500 });
  }
}
