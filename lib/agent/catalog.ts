import { db } from '@/lib/db';
import { findProductByAnyId, formatInr, type ShopProduct } from '@/lib/products';
import type { OutboundMessage } from './whatsapp';
import type { SessionContext } from './session';

export type Product = ShopProduct;

export const CATALOG_PAGE_SIZE = 6;

export function productCaption(p: Product, index?: number): string {
  const num = index !== undefined ? `*${index + 1}.* ` : '';
  const code = p.sku ? `${p.code} / ${p.sku}` : p.code;
  return `${num}*${p.name}*\n🆔 ${code}\n💰 ${formatInr(p.price)}\n📦 Stock: ${p.inventory}\n${p.description}\n\n_Reply *${p.code}* ya number se cart me add karein_`;
}

export function productToMessages(products: Product[], intro?: string): OutboundMessage[] {
  const messages: OutboundMessage[] = [];
  if (intro) {
    messages.push({ type: 'text', body: intro });
  }

  for (let i = 0; i < products.length; i++) {
    const p = products[i];
    const caption = productCaption(p, i);
    if (p.imageUrl) {
      messages.push({ type: 'image', link: p.imageUrl, caption });
    } else {
      messages.push({ type: 'text', body: caption });
    }
  }

  if (products.length === 0) {
    messages.push({
      type: 'text',
      body: 'Abhi match nahi mila. *catalog* likhein ya dusra budget/style try karein (jaise *2000 ke under kurta*).',
    });
  }

  return messages;
}

export async function getFeaturedProducts(limit = 2): Promise<Product[]> {
  const rows = await db.product.findMany({
    where: { isAvailable: true, inventory: { gt: 0 } },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return rows as Product[];
}

export async function getProductsByCategory(category: string): Promise<Product[]> {
  const rows = await db.product.findMany({
    where: {
      isAvailable: true,
      inventory: { gt: 0 },
      category: { equals: category, mode: 'insensitive' },
    },
    orderBy: { name: 'asc' },
  });
  return rows as Product[];
}

export type SearchOpts = {
  query?: string;
  maxPrice?: number;
  minPrice?: number;
  category?: string;
  limit?: number;
  offset?: number;
  /** If provided, search in-memory instead of extra DB round-trip */
  pool?: Product[];
};

function scoreProduct(p: Product, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const hay = [p.name, p.description, p.tags, p.category, p.code, p.sku || '']
    .join(' ')
    .toLowerCase();
  let score = 0;
  for (const t of tokens) {
    if (!t || t.length < 2) continue;
    if (p.code.toLowerCase() === t || (p.sku && p.sku.toLowerCase() === t)) score += 20;
    else if (p.name.toLowerCase().includes(t)) score += 8;
    else if (p.category.toLowerCase().includes(t)) score += 6;
    else if (p.tags?.toLowerCase().includes(t)) score += 5;
    else if (hay.includes(t)) score += 3;
  }
  return score;
}

const STOP = new Set([
  'the',
  'and',
  'for',
  'with',
  'under',
  'ke',
  'ki',
  'ka',
  'me',
  'mein',
  'ko',
  'se',
  'ek',
  'do',
  'hai',
  'hain',
  'chahiye',
  'dikhao',
  'show',
  'me',
  'some',
  'kuch',
  'please',
  'mujhe',
  'want',
  'need',
  'looking',
  'product',
  'products',
  'rs',
  'inr',
  'rupaye',
  'rupees',
]);

export function tokenizeQuery(query?: string): string[] {
  if (!query) return [];
  return query
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP.has(t) && !/^\d+$/.test(t));
}

/**
 * Score and filter products by free-text query, budget, and optional category.
 */
export function searchProducts(opts: SearchOpts): Product[] {
  const pool = (opts.pool || []).filter((p) => p.isAvailable && p.inventory > 0);
  let list = pool;

  if (opts.category) {
    const cat = opts.category.toLowerCase();
    list = list.filter((p) => p.category.toLowerCase() === cat);
  }
  if (opts.maxPrice !== undefined) {
    list = list.filter((p) => p.price <= opts.maxPrice!);
  }
  if (opts.minPrice !== undefined) {
    list = list.filter((p) => p.price >= opts.minPrice!);
  }

  const tokens = tokenizeQuery(opts.query);
  if (tokens.length > 0) {
    const ranked = list
      .map((p) => ({ p, score: scoreProduct(p, tokens) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || b.p.inventory - a.p.inventory);
    list = ranked.map((x) => x.p);
    // if nothing matched tokens, fall back to budget-filtered pool
    if (list.length === 0) {
      list = pool.filter((p) => {
        if (opts.category && p.category.toLowerCase() !== opts.category!.toLowerCase()) return false;
        if (opts.maxPrice !== undefined && p.price > opts.maxPrice) return false;
        if (opts.minPrice !== undefined && p.price < opts.minPrice) return false;
        return true;
      });
    }
  } else {
    list = [...list].sort((a, b) => b.inventory - a.inventory || a.name.localeCompare(b.name));
  }

  const offset = opts.offset || 0;
  const limit = opts.limit ?? CATALOG_PAGE_SIZE;
  return list.slice(offset, offset + limit);
}

/** Count matching products (for pagination messaging) */
export function countSearchMatches(opts: Omit<SearchOpts, 'limit' | 'offset'>): number {
  const all = searchProducts({ ...opts, limit: 1000, offset: 0 });
  return all.length;
}

export async function getInStockProducts(): Promise<Product[]> {
  const rows = await db.product.findMany({
    where: { isAvailable: true, inventory: { gt: 0 } },
    orderBy: { name: 'asc' },
  });
  return rows as Product[];
}

export function getCatalogPage(
  pool: Product[],
  offset = 0,
  limit = CATALOG_PAGE_SIZE
): { page: Product[]; total: number; hasMore: boolean } {
  const inStock = pool.filter((p) => p.isAvailable && p.inventory > 0);
  const page = inStock.slice(offset, offset + limit);
  return {
    page,
    total: inStock.length,
    hasMore: offset + limit < inStock.length,
  };
}

export async function resolveProduct(opts: {
  code?: string;
  name?: string;
  number?: number;
  lastShown: Product[];
  all: Product[];
}): Promise<Product | null> {
  if (opts.code) {
    const byId = await findProductByAnyId(opts.code);
    if (byId) return byId;
  }

  if (opts.number && opts.lastShown[opts.number - 1]) {
    return opts.lastShown[opts.number - 1];
  }

  if (opts.name) {
    const lower = opts.name.toLowerCase();
    const found =
      opts.lastShown.find(
        (p) =>
          p.name.toLowerCase().includes(lower) ||
          p.code.toLowerCase() === lower ||
          (p.sku && p.sku.toLowerCase() === lower)
      ) ||
      opts.all.find(
        (p) =>
          p.name.toLowerCase().includes(lower) ||
          p.code.toLowerCase() === lower ||
          (p.sku && p.sku.toLowerCase() === lower)
      );
    if (found) return found;

    // soft token match on name
    const tokens = tokenizeQuery(opts.name);
    if (tokens.length) {
      const ranked = opts.all
        .map((p) => ({ p, score: scoreProduct(p, tokens) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score);
      if (ranked[0]) return ranked[0].p;
    }
  }

  return null;
}

export function idsFromProducts(products: Product[]): string[] {
  return products.map((p) => p.id);
}

export function productsFromIds(all: Product[], ids: string[] | undefined): Product[] {
  if (!ids?.length) return [];
  return ids.map((id) => all.find((p) => p.id === id)).filter(Boolean) as Product[];
}

export async function withLastShown(
  context: SessionContext,
  products: Product[],
  extras?: Partial<SessionContext>
): Promise<SessionContext> {
  return {
    ...context,
    lastShownProductIds: idsFromProducts(products),
    ...extras,
  };
}

export function moreHint(hasMore: boolean): string {
  return hasMore
    ? '\n\n_Aur designs: *more* ya *aur* likhein_'
    : '';
}
