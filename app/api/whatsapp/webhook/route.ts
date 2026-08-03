import { NextResponse } from 'next/server';
import { processWhatsAppMessage } from '@/lib/agent/graph';

const VERIFY_TOKEN = process.env.WHATSAPP_VERIFY_TOKEN || 'whatsapp_shop_webhook_verify_token_2026';
const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

// ─── GET: Meta Webhook Verification ────────────────────────────────────────────
// Meta calls this once when you save the webhook URL in the developer portal.
// It sends hub.mode=subscribe, hub.verify_token, and hub.challenge.
// We must echo back the challenge string if the token matches.
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const mode = searchParams.get('hub.mode');
  const token = searchParams.get('hub.verify_token');
  const challenge = searchParams.get('hub.challenge');

  console.log('[WEBHOOK] Verification request received:', { mode, token, challenge });

  if (mode === 'subscribe' && token === VERIFY_TOKEN) {
    console.log('[WEBHOOK] ✅ Verified successfully! Returning challenge.');
    // Must return plain text challenge — NOT JSON
    return new Response(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  console.warn('[WEBHOOK] ❌ Token mismatch. Expected:', VERIFY_TOKEN, '| Received:', token);
  return NextResponse.json({ error: 'Forbidden: Verify token mismatch' }, { status: 403 });
}

// ─── POST: Inbound Message Handler ─────────────────────────────────────────────
// Meta sends all incoming WhatsApp messages here as POST events.
export async function POST(request: Request) {
  try {
    const body = await request.json();
    console.log('[WEBHOOK] Incoming event:\n', JSON.stringify(body, null, 2));

    // Always respond 200 immediately so Meta doesn't retry
    // Process the message asynchronously after
    const entry = body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const messageObj = value?.messages?.[0];

    if (!messageObj) {
      // Could be a status update (delivered, read) — ignore silently
      return NextResponse.json({ status: 'EVENT_RECEIVED' });
    }

    const from: string = messageObj.from; // Sender's phone number (e.g. "919876543210")
    let messageText = '';

    // Extract text from different message types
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

    console.log(`[WEBHOOK] Message from ${from}: "${messageText}"`);

    if (!messageText.trim()) {
      return NextResponse.json({ status: 'EVENT_RECEIVED' });
    }

    // ── Run through LangGraph AI agent ──────────────────────────────────────
    const replyText = await processWhatsAppMessage(from, messageText);
    console.log(`[WEBHOOK] Agent reply to ${from}: "${replyText.substring(0, 100)}..."`);

    // ── Send reply back via Meta WhatsApp Cloud API ──────────────────────────
    if (ACCESS_TOKEN && PHONE_NUMBER_ID) {
      const apiUrl = `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`;

      const graphRes = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: from,
          type: 'text',
          text: { body: replyText, preview_url: false },
        }),
      });

      const graphData = await graphRes.json();

      if (graphRes.ok) {
        console.log('[WEBHOOK] ✅ Reply sent successfully. Message ID:', graphData?.messages?.[0]?.id);
      } else {
        console.error('[WEBHOOK] ❌ Failed to send reply:', JSON.stringify(graphData));
      }
    } else {
      console.warn('[WEBHOOK] ⚠️ No ACCESS_TOKEN or PHONE_NUMBER_ID in env — reply not sent.');
    }

    return NextResponse.json({ status: 'EVENT_RECEIVED' });
  } catch (err: any) {
    console.error('[WEBHOOK] ❌ Error processing webhook:', err);
    // Always return 200 to Meta to prevent retries flooding your endpoint
    return NextResponse.json({ status: 'EVENT_RECEIVED' });
  }
}
