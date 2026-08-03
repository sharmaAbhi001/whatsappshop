import { NextResponse } from 'next/server';
import { processWhatsAppMessage } from '@/lib/agent/graph';

export async function POST(request: Request) {
  try {
    const { phone, message } = await request.json();

    if (!phone || !message) {
      return NextResponse.json({ error: 'Phone number and message text are required' }, { status: 400 });
    }

    const reply = await processWhatsAppMessage(phone, message);

    return NextResponse.json({
      success: true,
      phone,
      message,
      reply,
      timestamp: new Date().toISOString(),
    });
  } catch (err: any) {
    console.error('[SIMULATE ROUTE ERROR]', err);
    return NextResponse.json({ error: err.message || 'Simulation error' }, { status: 500 });
  }
}
