import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const preferences = await db.customerPreference.findMany({
      orderBy: { lastInteraction: 'desc' },
    });
    return NextResponse.json({ success: true, customers: preferences });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch customer preferences';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
