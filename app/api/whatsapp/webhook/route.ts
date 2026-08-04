import { NextResponse, after } from 'next/server';
import {
  processWhatsAppMessage,
  sendWhatsAppMessages,
  verifyWhatsAppSignature,
} from '@/lib/agent/graph';

export const maxDuration = 60;

function getVerifyToken(): string {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!token && process.env.NODE_ENV === 'production') {
    console.error('[WEBHOOK] WHATSAPP_VERIFY_TOKEN required in production');
  }
  return token || 'whatsapp_shop_webhook_verify_token_2026';
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  if (mode === 'subscribe' && token === getVerifyToken()) {
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return NextResponse.json({ error: 'Forbidden: Verify token mismatch' }, { status: 403 });
}

function extractInboundMessage(body: unknown): { from: string; messageText: string } | null {
  const b = body as {
    entry?: Array<{
      changes?: Array<{
        value?: {
          messages?: Array<{
            from: string;
            type: string;
            text?: { body?: string };
            interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
            button?: { text?: string };
            image?: { caption?: string };
          }>;
        };
      }>;
    }>;
  };

  const messageObj = b?.entry?.[0]?.changes?.[0]?.value?.messages?.[0];
  if (!messageObj) return null;

  const from = messageObj.from;
  let messageText = '';

  if (messageObj.type === 'text') {
    messageText = messageObj.text?.body || '';
  } else if (messageObj.type === 'interactive') {
    messageText =
      messageObj.interactive?.button_reply?.title ||
      messageObj.interactive?.list_reply?.title ||
      '';
  } else if (messageObj.type === 'button') {
    messageText = messageObj.button?.text || '';
  } else if (messageObj.type === 'image') {
    messageText = messageObj.image?.caption || 'image';
  }

  if (!from || !messageText.trim()) return null;
  return { from, messageText };
}

async function handleInboundAndReply(from: string, messageText: string) {
  console.log(`[WEBHOOK] Processing from ${from}: "${messageText}"`);
  const outbound = await processWhatsAppMessage(from, messageText);
  await sendWhatsAppMessages(from, outbound);
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('x-hub-signature-256');

    if (!verifyWhatsAppSignature(rawBody, signature)) {
      console.warn('[WEBHOOK] Invalid signature');
      return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
    }

    const body = JSON.parse(rawBody || '{}');
    const inbound = extractInboundMessage(body);

    if (inbound) {
      after(async () => {
        try {
          await handleInboundAndReply(inbound.from, inbound.messageText);
        } catch (err) {
          console.error('[WEBHOOK] Background error:', err);
        }
      });
    }

    return NextResponse.json({ status: 'EVENT_RECEIVED' });
  } catch (err) {
    console.error('[WEBHOOK] Error:', err);
    return NextResponse.json({ status: 'EVENT_RECEIVED' });
  }
}
