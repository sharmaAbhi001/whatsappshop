import { db } from '@/lib/db';
import type { CartItem } from '@prisma/client';
import type { ShopProduct } from '@/lib/products';

type Product = ShopProduct;
import { formatInr } from '@/lib/products';
import type { OutboundMessage } from './whatsapp.ts';

export async function getActiveCart(phone: string) {
  return db.cart.findUnique({
    where: { phone },
    include: { items: true },
  });
}

export async function ensureCart(phone: string) {
  let cart = await getActiveCart(phone);
  if (!cart) {
    cart = await db.cart.create({
      data: { phone, status: 'ACTIVE', totalAmount: 0 },
      include: { items: true },
    });
  }
  return cart;
}

export async function recomputeCartTotal(cartId: string) {
  const items = await db.cartItem.findMany({ where: { cartId } });
  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
  return db.cart.update({
    where: { id: cartId },
    data: { totalAmount: total },
    include: { items: true },
  });
}

export async function addToCart(
  phone: string,
  product: Product,
  quantity = 1
): Promise<{ ok: boolean; message: string; cart?: Awaited<ReturnType<typeof recomputeCartTotal>> }> {
  if (!product.isAvailable || product.inventory < 1) {
    return { ok: false, message: `Sorry, *${product.name}* (${product.code}) ab stock me nahi hai.` };
  }

  if (quantity > product.inventory) {
    return {
      ok: false,
      message: `*${product.name}* me sirf *${product.inventory}* pieces available hain.`,
    };
  }

  const cart = await ensureCart(phone);
  const existing = cart.items.find((i) => i.productId === product.id);
  const newQty = (existing?.quantity || 0) + quantity;

  if (newQty > product.inventory) {
    return {
      ok: false,
      message: `Cart me already ${existing?.quantity || 0} hain. Max stock: ${product.inventory}.`,
    };
  }

  if (existing) {
    await db.cartItem.update({
      where: { id: existing.id },
      data: { quantity: newQty },
    });
  } else {
    await db.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity,
      },
    });
  }

  const updated = await recomputeCartTotal(cart.id);
  return {
    ok: true,
    message: `✅ *${product.name}* (${product.code}) cart me add ho gaya! (x${quantity})`,
    cart: updated,
  };
}

export async function removeCartItems(
  phone: string,
  lineNumbers: number[]
): Promise<{ ok: boolean; message: string }> {
  const cart = await getActiveCart(phone);
  if (!cart || cart.items.length === 0) {
    return { ok: false, message: '🛒 Cart khali hai!' };
  }

  const toRemove = cart.items.filter((_, idx) => lineNumbers.includes(idx + 1));
  if (toRemove.length === 0) {
    return { ok: false, message: 'Ye item cart me nahi mila. Line number check karein.' };
  }

  for (const item of toRemove) {
    await db.cartItem.delete({ where: { id: item.id } });
  }

  await recomputeCartTotal(cart.id);
  const names = toRemove.map((i) => i.name).join(', ');
  return { ok: true, message: `🗑️ Removed: ${names}` };
}

export function cartSummaryText(items: CartItem[], total: number): string {
  if (items.length === 0) {
    return '🛒 *Aapka cart khali hai!*\n\nProduct code bhejein ya category choose karein.';
  }

  const lines = items
    .map(
      (item, idx) =>
        `${idx + 1}. *${item.name}* x${item.quantity} — ${formatInr(item.price * item.quantity)}`
    )
    .join('\n');

  return `🛒 *Your Cart:*\n\n${lines}\n\n💰 *Total:* *${formatInr(total)}*\n\n_Checkout ke liye *checkout* likhein_\n_Remove: *remove 1*_`;
}

export function cartToMessages(items: CartItem[], total: number): OutboundMessage[] {
  return [{ type: 'text', body: cartSummaryText(items, total) }];
}
