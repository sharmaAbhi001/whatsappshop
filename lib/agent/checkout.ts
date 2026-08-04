import { db } from '@/lib/db';
import type { CartItem } from '@prisma/client';
import { formatInr } from '@/lib/products';
import type { SessionContext, SessionStep } from './session';
import { updateSession } from './session';
import { getActiveCart } from './cart';
import type { OutboundMessage } from './whatsapp';

type ProductSnapshot = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  code?: string;
  sku?: string;
};

function shopUpi() {
  return process.env.SHOP_UPI_ID || 'shop@upi';
}

function shopName() {
  return process.env.SHOP_NAME || 'WhatsApp Fashion Shop';
}

export function parseLineSelection(message: string, itemCount: number): number[] | 'all' | null {
  const lower = message.toLowerCase().trim();
  if (['all', 'sab', 'sare', 'saare', 'poora', 'pura', 'full'].includes(lower)) {
    return 'all';
  }

  const nums = [...message.matchAll(/\d+/g)].map((m) => parseInt(m[0], 10));
  const valid = nums.filter((n) => n >= 1 && n <= itemCount);
  if (valid.length === 0) return null;
  return Array.from(new Set(valid));
}

export function parseQtyOverrides(
  message: string,
  selectedItems: CartItem[]
): Record<string, number> | null {
  const lower = message.toLowerCase().trim();
  if (['skip', 'ok', 'okay', 'same', 'default', 'default qty', 'continue', 'aage'].includes(lower)) {
    const map: Record<string, number> = {};
    for (const item of selectedItems) {
      map[item.id] = item.quantity;
    }
    return map;
  }

  const map: Record<string, number> = {};
  const re = /(\d+)\s*(?:qty|x|:|-)\s*(\d+)/gi;
  let match: RegExpExecArray | null;
  let found = false;
  while ((match = re.exec(message)) !== null) {
    found = true;
    const line = parseInt(match[1], 10);
    const qty = parseInt(match[2], 10);
    const item = selectedItems[line - 1];
    if (item && qty > 0) {
      map[item.id] = qty;
    }
  }

  if (!found) {
    const only = parseInt(lower, 10);
    if (!isNaN(only) && selectedItems.length === 1 && only > 0) {
      map[selectedItems[0].id] = only;
      return map;
    }
    return null;
  }

  for (const item of selectedItems) {
    if (map[item.id] === undefined) map[item.id] = item.quantity;
  }
  return map;
}

export async function handleCheckoutStep(
  phone: string,
  message: string,
  step: SessionStep,
  context: SessionContext
): Promise<{ messages: OutboundMessage[]; step: SessionStep; context: SessionContext; done?: boolean }> {
  const lower = message.toLowerCase().trim();

  if (['cancel', 'band karo', 'ruk jao', 'abort'].includes(lower)) {
    await updateSession(phone, 'IDLE', {});
    return {
      messages: [
        {
          type: 'text',
          body: 'Checkout cancel ho gaya. Cart same hai. *hi* bol ke continue karein.',
        },
      ],
      step: 'IDLE',
      context: {},
    };
  }

  const cart = await getActiveCart(phone);
  if (!cart || cart.items.length === 0) {
    await updateSession(phone, 'IDLE', context);
    return {
      messages: [{ type: 'text', body: 'Cart khali hai — pehle products add karein!' }],
      step: 'IDLE',
      context,
    };
  }

  if (step === 'CHECKOUT_SELECT') {
    const selection = parseLineSelection(message, cart.items.length);
    if (!selection) {
      return {
        messages: [
          {
            type: 'text',
            body: `Kaunse items order karein?\n\n${cart.items
              .map((i, idx) => `${idx + 1}. ${i.name} x${i.quantity} — ${formatInr(i.price * i.quantity)}`)
              .join('\n')}\n\n_Reply: *sab* ya line numbers jaise *1,3*_`,
          },
        ],
        step: 'CHECKOUT_SELECT',
        context,
      };
    }

    const selected =
      selection === 'all'
        ? cart.items
        : cart.items.filter((_, idx) => selection.includes(idx + 1));

    const nextCtx: SessionContext = {
      ...context,
      selectedCartItemIds: selected.map((i) => i.id),
      pendingQtyMap: Object.fromEntries(selected.map((i) => [i.id, i.quantity])),
    };

    await updateSession(phone, 'CHECKOUT_QTY', nextCtx);
    return {
      messages: [
        {
          type: 'text',
          body: `Selected:\n${selected
            .map((i, idx) => `${idx + 1}. ${i.name} (current qty ${i.quantity})`)
            .join('\n')}\n\nQuantity change chahiye?\nExample: *1 qty 2, 2 qty 1*\nYa *skip* likhein same qty ke liye.`,
        },
      ],
      step: 'CHECKOUT_QTY',
      context: nextCtx,
    };
  }

  if (step === 'CHECKOUT_QTY') {
    const selectedItems = cart.items.filter((i) => context.selectedCartItemIds?.includes(i.id));
    const qtyMap = parseQtyOverrides(message, selectedItems);
    if (!qtyMap) {
      return {
        messages: [
          {
            type: 'text',
            body: 'Format: *1 qty 2* ya *skip* for default quantities.',
          },
        ],
        step: 'CHECKOUT_QTY',
        context,
      };
    }

    for (const item of selectedItems) {
      const qty = qtyMap[item.id] || item.quantity;
      const product = await db.product.findUnique({ where: { id: item.productId } });
      if (!product || product.inventory < qty) {
        return {
          messages: [
            {
              type: 'text',
              body: `*${item.name}* ke liye enough stock nahi (available: ${product?.inventory ?? 0}). Qty kam karein.`,
            },
          ],
          step: 'CHECKOUT_QTY',
          context,
        };
      }
    }

    const nextCtx: SessionContext = { ...context, pendingQtyMap: qtyMap };
    await updateSession(phone, 'COLLECT_NAME', nextCtx);
    return {
      messages: [{ type: 'text', body: '📝 Apna *full name* likhein (delivery ke liye):' }],
      step: 'COLLECT_NAME',
      context: nextCtx,
    };
  }

  if (step === 'COLLECT_NAME') {
    if (message.trim().length < 2) {
      return {
        messages: [{ type: 'text', body: 'Please valid name bhejein.' }],
        step: 'COLLECT_NAME',
        context,
      };
    }
    const nextCtx = { ...context, draftName: message.trim() };
    await updateSession(phone, 'COLLECT_ADDRESS', nextCtx);
    return {
      messages: [
        {
          type: 'text',
          body: '📍 *Full delivery address* bhejein (house/street, area, city, pincode):',
        },
      ],
      step: 'COLLECT_ADDRESS',
      context: nextCtx,
    };
  }

  if (step === 'COLLECT_ADDRESS') {
    if (message.trim().length < 10) {
      return {
        messages: [
          {
            type: 'text',
            body: 'Address thoda detailed chahiye — street, city, pincode sab likhein.',
          },
        ],
        step: 'COLLECT_ADDRESS',
        context,
      };
    }
    const nextCtx = { ...context, draftAddress: message.trim() };
    await updateSession(phone, 'COLLECT_PAYMENT', nextCtx);
    return {
      messages: [
        {
          type: 'text',
          body: `Payment kaise karein?\n\n1. *UPI* — pay to \`${shopUpi()}\`\n2. *COD* — Cash on Delivery\n\n_Reply *UPI* ya *COD*_`,
        },
      ],
      step: 'COLLECT_PAYMENT',
      context: nextCtx,
    };
  }

  if (step === 'COLLECT_PAYMENT') {
    const isUpi = lower.includes('upi') || lower === '1';
    const isCod = lower.includes('cod') || lower.includes('cash') || lower === '2';
    if (!isUpi && !isCod) {
      return {
        messages: [{ type: 'text', body: 'Please reply *UPI* ya *COD*.' }],
        step: 'COLLECT_PAYMENT',
        context,
      };
    }
    const nextCtx: SessionContext = {
      ...context,
      paymentMethod: isCod ? 'COD' : 'UPI',
    };
    await updateSession(phone, 'CONFIRM', nextCtx);

    const selectedItems = cart.items.filter((i) => context.selectedCartItemIds?.includes(i.id));
    const lines = selectedItems
      .map((i) => {
        const qty = nextCtx.pendingQtyMap?.[i.id] || i.quantity;
        return `• ${i.name} x${qty} — ${formatInr(i.price * qty)}`;
      })
      .join('\n');
    const total = selectedItems.reduce((s, i) => {
      const qty = nextCtx.pendingQtyMap?.[i.id] || i.quantity;
      return s + i.price * qty;
    }, 0);

    return {
      messages: [
        {
          type: 'text',
          body: `📋 *Confirm Order — ${shopName()}*\n\n👤 ${nextCtx.draftName}\n📍 ${nextCtx.draftAddress}\n\n${lines}\n\n💰 *Total:* ${formatInr(total)}\n💳 ${nextCtx.paymentMethod}\n\n_Confirm ke liye *YES* / *HAAN*_\n_Cancel: *cancel*_`,
        },
      ],
      step: 'CONFIRM',
      context: nextCtx,
    };
  }

  if (step === 'CONFIRM') {
    const yes = ['yes', 'haan', 'han', 'confirm', 'ok', 'okay', 'ha', 'y'].includes(lower);
    if (!yes) {
      return {
        messages: [{ type: 'text', body: '*YES* likhein confirm karne ke liye, ya *cancel*.' }],
        step: 'CONFIRM',
        context,
      };
    }

    return placeOrder(phone, cart.items, context);
  }

  await updateSession(phone, 'CHECKOUT_SELECT', context);
  return {
    messages: [
      {
        type: 'text',
        body: `🧾 *Checkout*\n\n${cart.items
          .map((i, idx) => `${idx + 1}. ${i.name} x${i.quantity} — ${formatInr(i.price * i.quantity)}`)
          .join('\n')}\n\n💰 Total cart: ${formatInr(cart.totalAmount)}\n\nKaunse items order karein?\n_Reply *sab* ya numbers *1,2*_`,
      },
    ],
    step: 'CHECKOUT_SELECT',
    context,
  };
}

async function placeOrder(
  phone: string,
  allItems: CartItem[],
  context: SessionContext
): Promise<{ messages: OutboundMessage[]; step: SessionStep; context: SessionContext; done?: boolean }> {
  const selectedItems = allItems.filter((i) => context.selectedCartItemIds?.includes(i.id));
  if (selectedItems.length === 0) {
    return {
      messages: [{ type: 'text', body: 'No items selected.' }],
      step: 'IDLE',
      context: {},
    };
  }

  const snapshot: ProductSnapshot[] = [];
  for (const i of selectedItems) {
    const qty = context.pendingQtyMap?.[i.id] || i.quantity;
    const p = await db.product.findUnique({ where: { id: i.productId } });
    snapshot.push({
      productId: i.productId,
      name: i.name,
      price: i.price,
      quantity: qty,
      code: p?.code,
      sku: p?.sku || undefined,
    });
  }

  const total = snapshot.reduce((s, i) => s + i.price * i.quantity, 0);
  const paymentMethod = context.paymentMethod || 'UPI';
  const paymentStatus = paymentMethod === 'COD' ? 'COD' : 'PENDING';

  let orderNumber = '';
  try {
    await db.$transaction(async (tx) => {
      for (const item of snapshot) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product || product.inventory < item.quantity) {
          throw new Error(`Stock issue for ${item.name}`);
        }
        const newInv = product.inventory - item.quantity;
        await tx.product.update({
          where: { id: item.productId },
          data: {
            inventory: newInv,
            isAvailable: newInv > 0,
          },
        });
      }

      for (let attempt = 0; attempt < 5; attempt++) {
        orderNumber = `WS-${Math.floor(100000 + Math.random() * 900000)}`;
        try {
          await tx.order.create({
            data: {
              orderNumber,
              phone,
              customerName: context.draftName || 'Customer',
              shippingAddress: context.draftAddress || '',
              items: JSON.stringify(snapshot),
              totalAmount: total,
              paymentStatus,
              paymentMethod,
              orderStatus: 'NEW',
            },
          });
          break;
        } catch {
          if (attempt === 4) throw new Error('Could not allocate order number');
        }
      }

      const cart = await tx.cart.findUnique({ where: { phone }, include: { items: true } });
      if (cart) {
        for (const item of selectedItems) {
          try {
            await tx.cartItem.delete({ where: { id: item.id } });
          } catch {
            /* already gone */
          }
        }
        const remaining = await tx.cartItem.findMany({ where: { cartId: cart.id } });
        if (remaining.length === 0) {
          await tx.cart.delete({ where: { id: cart.id } });
        } else {
          const newTotal = remaining.reduce((s, i) => s + i.price * i.quantity, 0);
          await tx.cart.update({
            where: { id: cart.id },
            data: { totalAmount: newTotal },
          });
        }
      }
    });
  } catch (err) {
    console.error('[CHECKOUT placeOrder]', err);
    return {
      messages: [
        {
          type: 'text',
          body: 'Order place nahi ho paya (stock/server issue). Thodi der baad try karein ya shop se contact karein.',
        },
      ],
      step: 'IDLE',
      context: {},
    };
  }

  await updateSession(phone, 'IDLE', {});

  const payHint =
    paymentMethod === 'COD'
      ? '💵 *COD* selected — delivery pe cash ready rakhein.'
      : `💳 UPI se pay karein: \`${shopUpi()}\`\nOrder ID reference me likhein: *${orderNumber}*`;

  return {
    messages: [
      {
        type: 'text',
        body: `🎉 *Order confirmed!*\n\n🆔 *${orderNumber}*\n👤 ${context.draftName}\n📍 ${context.draftAddress}\n\n${snapshot
          .map((i) => `• ${i.name} x${i.quantity} — ${formatInr(i.price * i.quantity)}`)
          .join('\n')}\n\n💰 *Total:* ${formatInr(total)}\n\n${payHint}\n\nDhanyavaad! 🙏 Shop jaldi confirm karegi.`,
      },
    ],
    step: 'IDLE',
    context: {},
    done: true,
  };
}
