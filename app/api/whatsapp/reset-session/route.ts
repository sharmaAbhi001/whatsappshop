import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { resetSession, clearCustomerCart } from '@/lib/agent/graph';
import { db } from '@/lib/db';

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { phone, clearLogs } = await request.json();
    if (!phone) {
      return NextResponse.json({ error: 'Phone is required' }, { status: 400 });
    }

    await resetSession(phone);
    await clearCustomerCart(phone);

    if (clearLogs) {
      await db.whatsAppLog.deleteMany({ where: { phone } });
    }

    return NextResponse.json({
      success: true,
      message: `Session and cart reset for ${phone}`,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Reset failed';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
