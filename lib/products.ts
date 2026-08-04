import { db } from '@/lib/db';

/** Explicit product shape used by agent + admin (includes code/sku). */
export type ShopProduct = {
  id: string;
  code: string;
  sku: string | null;
  name: string;
  description: string;
  price: number;
  inventory: number;
  category: string;
  imageUrl: string;
  imageKey: string | null;
  tags: string;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
};

/** Generate next auto product code: P-0001, P-0002, ... */
export async function generateNextProductCode(): Promise<string> {
  const products = await db.product.findMany({
    select: { code: true },
    orderBy: { createdAt: 'desc' },
    take: 200,
  });

  let max = 0;
  for (const p of products) {
    const m = (p as { code?: string }).code?.match(/^P-(\d+)$/i);
    if (m) {
      const n = parseInt(m[1], 10);
      if (n > max) max = n;
    }
  }

  return `P-${String(max + 1).padStart(4, '0')}`;
}

/** Lookup product by code, sku, or internal id (case-insensitive). */
export async function findProductByAnyId(ref: string): Promise<ShopProduct | null> {
  const raw = ref.trim();
  if (!raw) return null;

  const product = await db.product.findFirst({
    where: {
      OR: [
        { code: { equals: raw, mode: 'insensitive' } },
        { sku: { equals: raw, mode: 'insensitive' } },
        { id: raw },
      ],
    },
  });

  return product as ShopProduct | null;
}

export function formatInr(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}
