import { NextResponse } from 'next/server';
import { processWhatsAppMessage, flattenMessages } from '@/lib/agent/graph';
import { verifyAdminRequest } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const { phone, message } = await request.json();

    if (!phone || !message) {
      return NextResponse.json({ error: 'Phone number and message text are required' }, { status: 400 });
    }

    const outbound = await processWhatsAppMessage(phone, message);
    const reply = flattenMessages(outbound);

    return NextResponse.json({
      success: true,
      phone,
      message,
      reply,
      messages: outbound,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    console.error('[SIMULATE ROUTE ERROR]', err);
    const message = err instanceof Error ? err.message : 'Simulation error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
