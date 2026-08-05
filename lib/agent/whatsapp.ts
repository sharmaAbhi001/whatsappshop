import crypto from 'crypto';

export type OutboundMessage =
  | { type: 'text'; body: string }
  | { type: 'image'; link: string; caption: string };

const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Force JPEG for hosts that often serve WebP (Meta image messages reject WebP).
 * Unsplash: drop auto=format, set fm=jpg.
 * Cloudinary: insert f_jpg in the transform segment when missing.
 */
export function normalizeWhatsAppImageLink(url: string): string {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();

    if (host === 'images.unsplash.com' || host.endsWith('.unsplash.com')) {
      u.searchParams.delete('auto');
      u.searchParams.set('fm', 'jpg');
      return u.toString();
    }

    // https://res.cloudinary.com/<cloud>/image/upload/<transforms>/v123/path.jpg
    if (host === 'res.cloudinary.com' || host.endsWith('.cloudinary.com')) {
      const parts = u.pathname.split('/');
      const uploadIdx = parts.indexOf('upload');
      if (uploadIdx !== -1 && parts.length > uploadIdx + 1) {
        let forced = false;
        for (let i = uploadIdx + 1; i < parts.length; i++) {
          const seg = parts[i];
          // Skip version folder (v1234) and bare public_id segments without transforms
          if (/^v\d+$/.test(seg) || !seg.includes('_')) continue;
          if (/(^|,)f_jpg(,|$)/.test(seg)) {
            forced = true;
            break;
          }
          if (/(^|,)f_[a-z0-9]+(,|$)/i.test(seg)) {
            parts[i] = seg.replace(/(^|,)f_[a-z0-9]+(?=,|$)/i, '$1f_jpg');
            forced = true;
            break;
          }
        }
        if (!forced) {
          parts.splice(uploadIdx + 1, 0, 'f_jpg');
        }
        u.pathname = parts.join('/');
      }
      return u.toString();
    }

    return url;
  } catch {
    return url;
  }
}

function truncateLink(link: string, max = 80): string {
  return link.length <= max ? link : `${link.slice(0, max)}…`;
}

type GraphSendResult =
  | { ok: true; messageId?: string }
  | { ok: false; error: unknown; network?: boolean };

async function postGraphMessage(
  apiUrl: string,
  body: Record<string, unknown>
): Promise<GraphSendResult> {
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
      return { ok: false, error: data };
    }
    return { ok: true, messageId: data?.messages?.[0]?.id };
  } catch (err) {
    return { ok: false, error: err, network: true };
  }
}

function textPayload(to: string, text: string): Record<string, unknown> {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'text',
    text: { body: text, preview_url: false },
  };
}

function imagePayload(to: string, link: string, caption: string): Record<string, unknown> {
  return {
    messaging_product: 'whatsapp',
    recipient_type: 'individual',
    to,
    type: 'image',
    image: {
      link,
      caption: caption.slice(0, 1024),
    },
  };
}

export async function sendWhatsAppMessages(to: string, messages: OutboundMessage[]) {
  if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
    console.warn('[WA] Missing ACCESS_TOKEN or PHONE_NUMBER_ID — messages not sent to Meta');
    return { sent: false as const, reason: 'missing_credentials' as const, sentCount: 0, failed: 0, fallback: 0 };
  }

  const apiUrl = `https://graph.facebook.com/v21.0/${PHONE_NUMBER_ID}/messages`;
  let sentCount = 0;
  let failed = 0;
  let fallback = 0;

  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    const indexLabel = `${i + 1}/${messages.length}`;

    if (msg.type === 'text') {
      const result = await postGraphMessage(apiUrl, textPayload(to, msg.body));
      if (result.ok) {
        sentCount++;
        console.log('[WA] Sent message', indexLabel, 'type=text', result.messageId);
      } else {
        failed++;
        console.error(
          '[WA] Send failed',
          indexLabel,
          'type=text',
          result.network ? 'network' : JSON.stringify(result.error)
        );
      }
    } else {
      const link = normalizeWhatsAppImageLink(msg.link);
      const caption = msg.caption.slice(0, 1024);
      const result = await postGraphMessage(apiUrl, imagePayload(to, link, caption));

      if (result.ok) {
        sentCount++;
        console.log(
          '[WA] Sent message',
          indexLabel,
          'type=image',
          truncateLink(link),
          result.messageId
        );
      } else {
        console.error(
          '[WA] Send failed',
          indexLabel,
          'type=image',
          truncateLink(link),
          result.network ? 'network' : JSON.stringify(result.error)
        );

        // Product details must still reach the user when Meta rejects image.link
        await sleep(350);
        const fb = await postGraphMessage(apiUrl, textPayload(to, caption));
        if (fb.ok) {
          fallback++;
          sentCount++;
          console.log(
            '[WA] Fallback sent',
            indexLabel,
            'type=text (image failed)',
            fb.messageId
          );
        } else {
          failed++;
          console.error(
            '[WA] Fallback failed',
            indexLabel,
            'type=text',
            fb.network ? 'network' : JSON.stringify(fb.error)
          );
        }
      }
    }

    if (i < messages.length - 1) {
      await sleep(350);
    }
  }

  console.log('[WA] Send summary', { to, total: messages.length, sentCount, failed, fallback });
  return { sent: true as const, sentCount, failed, fallback };
}

/** Flatten outbound for logging / simulator */
export function flattenMessages(messages: OutboundMessage[]): string {
  return messages
    .map((m) => (m.type === 'text' ? m.body : `[Image]\n${m.caption}`))
    .join('\n\n---\n\n');
}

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
