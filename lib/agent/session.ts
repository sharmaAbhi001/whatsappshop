import { db } from '@/lib/db';

export type SessionStep =
  | 'IDLE'
  | 'BROWSE'
  | 'CART'
  | 'CHECKOUT_SELECT'
  | 'CHECKOUT_QTY'
  | 'COLLECT_NAME'
  | 'COLLECT_ADDRESS'
  | 'COLLECT_PAYMENT'
  | 'CONFIRM';

export type SessionContext = {
  lastShownProductIds?: string[];
  lastShownCategories?: string[];
  selectedCartItemIds?: string[];
  pendingQtyMap?: Record<string, number>; // cartItemId -> qty
  draftName?: string;
  draftAddress?: string;
  paymentMethod?: 'UPI' | 'COD';
  /** Pagination for catalog / search results */
  catalogOffset?: number;
  lastSearch?: {
    query?: string;
    maxPrice?: number;
    minPrice?: number;
    category?: string;
    mode?: 'catalog' | 'search' | 'category';
  };
};

export async function getOrCreateSession(phone: string) {
  let session = await db.conversationSession.findUnique({ where: { phone } });
  if (!session) {
    session = await db.conversationSession.create({
      data: { phone, step: 'IDLE', context: JSON.stringify({}) },
    });
  }
  return session;
}

export function parseContext(raw: string | null | undefined): SessionContext {
  if (!raw) return {};
  try {
    return JSON.parse(raw) as SessionContext;
  } catch {
    return {};
  }
}

export async function updateSession(
  phone: string,
  step: SessionStep,
  context: SessionContext
) {
  return db.conversationSession.upsert({
    where: { phone },
    create: {
      phone,
      step,
      context: JSON.stringify(context),
    },
    update: {
      step,
      context: JSON.stringify(context),
    },
  });
}

export async function resetSession(phone: string) {
  await db.conversationSession.upsert({
    where: { phone },
    create: { phone, step: 'IDLE', context: JSON.stringify({}) },
    update: { step: 'IDLE', context: JSON.stringify({}) },
  });
}

export async function clearCustomerCart(phone: string) {
  const cart = await db.cart.findUnique({ where: { phone } });
  if (cart) {
    await db.cart.delete({ where: { id: cart.id } });
  }
}
