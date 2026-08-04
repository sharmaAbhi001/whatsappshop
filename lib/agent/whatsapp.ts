export type OutboundMessage =
  | { type: 'text'; body: string }
  | { type: 'image'; link: string; caption: string };

const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

export async function sendWhatsAppMessages(to: string, messages: OutboundMessage[]) {
  if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
    console.warn('[WA] Missing ACCESS_TOKEN or PHONE_NUMBER_ID — messages not sent to Meta');
    return { sent: false, reason: 'missing_credentials' as const };
  }

  const apiUrl = `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`;

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    let body: Record<string, unknown>;

    if (msg.type === 'text') {
      body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'text',
        text: { body: msg.body, preview_url: false },
      };
    } else {
      body = {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to,
        type: 'image',
        image: {
          link: msg.link,
          caption: msg.caption.slice(0, 1024),
        },
      };
    }

    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        console.error('[WA] Send failed:', JSON.stringify(data));
      } else {
        console.log('[WA] Sent message', i + 1, data?.messages?.[0]?.id);
      }
    } catch (err) {
      console.error('[WA] Send error:', err);
    }

    if (i < messages.length - 1) {
      await sleep(350);
    }
  }

  return { sent: true as const };
}

/** Flatten outbound for logging / simulator */
export function flattenMessages(messages: OutboundMessage[]): string {
  return messages
    .map((m) => (m.type === 'text' ? m.body : `[Image]\n${m.caption}`))
    .join('\n\n---\n\n');
}

import crypto from 'crypto';

/**
 * Meta signs webhook POSTs with the App Secret (x-hub-signature-256).
 * - If WHATSAPP_APP_SECRET is set: verify signature (reject if missing/wrong).
 * - If unset: accept the request and log a warning (common during first-time Meta setup).
 *   Set the secret in Vercel for production security:
 *   Meta App → Settings → Basic → App Secret.
 */
export function verifyWhatsAppSignature(rawBody: string, signatureHeader: string | null): boolean {
  const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
  if (!appSecret) {
    console.warn(
      '[WA] WHATSAPP_APP_SECRET unset — accepting webhook without signature check. ' +
        'Add App Secret (Meta → Settings → Basic) to secure production.'
    );
    return true;
  }

  if (!signatureHeader?.startsWith('sha256=')) {
    console.warn('[WA] Missing or invalid x-hub-signature-256 header');
    return false;
  }

  const expected = signatureHeader.slice('sha256='.length);
  const hmac = crypto.createHmac('sha256', appSecret).update(rawBody, 'utf8').digest('hex');

  try {
    const a = Buffer.from(expected, 'hex');
    const b = Buffer.from(hmac, 'hex');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}
