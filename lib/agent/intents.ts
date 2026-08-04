import { ChatOpenAI } from '@langchain/openai';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import type { SessionStep } from './session';
import { formatInr, type ShopProduct } from '@/lib/products';
import { getShopFactsBlock, shopName } from './shop';

type Product = ShopProduct;

export type IntentAction =
  | 'GREETING'
  | 'SHOW_CATALOG'
  | 'SEARCH_PRODUCTS'
  | 'BROWSE_CATEGORY'
  | 'LOOKUP_PRODUCT'
  | 'STOCK_QUERY'
  | 'SHOP_INFO'
  | 'ADD_TO_CART'
  | 'REMOVE_FROM_CART'
  | 'UPDATE_QTY'
  | 'VIEW_CART'
  | 'CHECKOUT'
  | 'MORE'
  | 'GENERAL';

export type UserIntent = {
  action: IntentAction;
  targetCategory?: string;
  targetProductName?: string;
  targetProductCode?: string;
  targetProductNumber?: number;
  targetProductNumbers?: number[];
  quantity?: number;
  query?: string;
  maxPrice?: number;
  minPrice?: number;
  replyHint?: string;
};

export function getOpenAiLlm() {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  const isValid =
    apiKey && !apiKey.includes('sample') && !apiKey.includes('your_') && apiKey.startsWith('sk-');
  return isValid
    ? new ChatOpenAI({
        openAIApiKey: apiKey,
        modelName: 'gpt-4o-mini',
        temperature: 0.4,
      })
    : null;
}

/** Parse budget from phrases: "under 2000", "2000 ke under", "below 1500" */
export function parseBudget(message: string): { maxPrice?: number; minPrice?: number } {
  const lower = message.toLowerCase();
  const under =
    lower.match(/(?:under|below|upto|up to|max|budget)\s*(?:rs\.?|₹|inr)?\s*(\d{3,6})/i) ||
    lower.match(/(\d{3,6})\s*(?:ke under|se kam|tak|se neeche)/i);
  if (under) {
    return { maxPrice: parseInt(under[1], 10) };
  }
  const range = lower.match(/(\d{3,6})\s*(?:to|-|se)\s*(\d{3,6})/);
  if (range) {
    return { minPrice: parseInt(range[1], 10), maxPrice: parseInt(range[2], 10) };
  }
  return {};
}

/** Quantity from "2 piece", "do piece", "qty 3" */
export function parseQuantity(message: string): number | undefined {
  const lower = message.toLowerCase();
  const m =
    lower.match(/(\d+)\s*(?:piece|pcs|pc|qty|quantity|number|nos?)/i) ||
    lower.match(/(?:qty|quantity|x)\s*(\d+)/i);
  if (m) return Math.max(1, parseInt(m[1], 10));

  const hindi: Record<string, number> = {
    ek: 1,
    do: 2,
    teen: 3,
    char: 4,
    paanch: 5,
  };
  for (const [w, n] of Object.entries(hindi)) {
    if (new RegExp(`\\b${w}\\s*(?:piece|pcs|number)?\\b`, 'i').test(lower) && lower.includes('add')) {
      return n;
    }
  }
  return undefined;
}

/** Resolve ordinal words to 1-based index */
export function parseOrdinal(message: string): number | undefined {
  const lower = message.toLowerCase();
  if (/\b(pehle|pehla|first|1st|is wala|ye wala|this one)\b/.test(lower)) return 1;
  if (/\b(second|dusra|2nd)\b/.test(lower)) return 2;
  if (/\b(third|teesra|3rd)\b/.test(lower)) return 3;
  if (/\b(fourth|chautha|4th)\b/.test(lower)) return 4;
  if (/\b(fifth|paanchwa|5th)\b/.test(lower)) return 5;
  return undefined;
}

export function looksLikeProductDemand(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    /\b(chahiye|dikhao|dikha|show|need|want|looking for|search|find|mujhe|kya hai|collection|design|wedding|shaadi|party|casual|festive|budget)\b/.test(
      lower
    ) ||
    parseBudget(message).maxPrice !== undefined ||
    parseBudget(message).minPrice !== undefined
  );
}

/** Keyword / rule-based intent when LLM unavailable or in checkout steps */
export function keywordIntent(
  message: string,
  categories: string[],
  lastProducts: Product[],
  step: SessionStep
): UserIntent {
  const lower = message.toLowerCase().trim();
  const budget = parseBudget(message);
  const qty = parseQuantity(message);
  const ordinal = parseOrdinal(message);

  if (['hi', 'hii', 'hello', 'hey', 'namaste', 'namastey', 'start', 'menu'].includes(lower)) {
    return { action: 'GREETING' };
  }

  if (
    /^(more|aur|next|ager|aage|next page|aur dikhao|more products)$/i.test(lower) ||
    lower === 'aur' ||
    lower === 'more'
  ) {
    return { action: 'MORE' };
  }

  if (
    /\b(catalog|catalogue|collection|saare product|all product|poora catalog|full catalog|products dikhao|sab dikhao)\b/i.test(
      lower
    ) ||
    lower === 'catalog' ||
    lower === 'products'
  ) {
    return {
      action: 'SHOW_CATALOG',
      replyHint: 'Yeh raha hamara collection — photo ke saath codes hain.',
      ...budget,
    };
  }

  if (
    /\b(delivery|shipping|cod|upi|payment|return|exchange|policy|kitne din|kab milega|shop kahan)\b/i.test(
      lower
    )
  ) {
    return { action: 'SHOP_INFO' };
  }

  if (/^(cart|mycart|my cart|basket|bag|card)$/i.test(lower) || lower.includes('mera cart') || lower.includes('cart dikhao')) {
    return { action: 'VIEW_CART' };
  }

  if (
    lower.includes('checkout') ||
    lower.includes('place order') ||
    lower.includes('order karo') ||
    lower.includes('buy now') ||
    lower === 'pay' ||
    (lower.includes('bill') && !lower.includes('product'))
  ) {
    return { action: 'CHECKOUT' };
  }

  if (lower.includes('remove') || lower.includes('nikal') || lower.includes('delete') || lower.includes('hatao')) {
    const nums = [...message.matchAll(/\d+/g)].map((m) => parseInt(m[0], 10));
    return {
      action: 'REMOVE_FROM_CART',
      targetProductNumbers: nums.length ? nums : undefined,
      targetProductNumber: nums[0],
    };
  }

  // Add with ordinal / buy language
  const isAdd =
    /\b(buy|add|cart me|add karo|le lo|lena hai|order ye)\b/i.test(lower) ||
    lower.startsWith('buy ') ||
    lower.startsWith('add ');

  if (isAdd || ordinal) {
    const ord = ordinal || parseInt(lower.replace(/\D/g, ''), 10);
    if (ordinal || (step === 'BROWSE' && !isNaN(ord) && lastProducts[ord - 1])) {
      return {
        action: 'ADD_TO_CART',
        targetProductNumber: ordinal || (isNaN(ord) ? 1 : ord),
        quantity: qty || 1,
      };
    }
    if (isAdd) {
      return {
        action: 'ADD_TO_CART',
        targetProductName: message.replace(/^(buy|add)\s+/i, '').trim(),
        quantity: qty || 1,
      };
    }
  }

  // Stock / price query
  if (/\b(stock|kitne|price|kitna|kitne ka|available|availability|kitne me)\b/i.test(lower)) {
    const codeMatch = message.match(/\b(P-\d{3,5}|[A-Z]{2,}[A-Z0-9_-]{2,})\b/i);
    return {
      action: 'STOCK_QUERY',
      targetProductCode: codeMatch?.[1]?.toUpperCase(),
      targetProductName: codeMatch ? undefined : message,
      query: message,
    };
  }

  // Product code / SKU
  const codeMatch = message.match(/\b(P-\d{3,5}|[A-Z]{2,}[A-Z0-9_-]{2,})\b/i);
  if (codeMatch && !['COD', 'UPI', 'ALL', 'YES', 'HAAN'].includes(codeMatch[1].toUpperCase())) {
    const code = codeMatch[1].toUpperCase();
    if (isAdd || /\b(le|lo|karo)\b/.test(lower)) {
      return { action: 'ADD_TO_CART', targetProductCode: code, quantity: qty || 1 };
    }
    return { action: 'LOOKUP_PRODUCT', targetProductCode: code };
  }

  // Category browse
  for (const cat of categories) {
    if (lower.includes(cat.toLowerCase()) && !looksLikeProductDemand(message) && !budget.maxPrice) {
      return { action: 'BROWSE_CATEGORY', targetCategory: cat };
    }
    if (lower.includes(cat.toLowerCase())) {
      return {
        action: 'SEARCH_PRODUCTS',
        query: message,
        targetCategory: cat,
        ...budget,
        replyHint: `*${cat}* options:`,
      };
    }
  }

  // Bare number
  const num = parseInt(lower, 10);
  if (!isNaN(num) && num >= 1 && String(num) === lower.replace(/\s/g, '')) {
    if (step === 'BROWSE' && lastProducts[num - 1]) {
      return { action: 'ADD_TO_CART', targetProductNumber: num, quantity: 1 };
    }
    if (categories[num - 1]) {
      return { action: 'BROWSE_CATEGORY', targetCategory: categories[num - 1] };
    }
    if (lastProducts[num - 1]) {
      return { action: 'ADD_TO_CART', targetProductNumber: num, quantity: 1 };
    }
  }

  // Natural search / demand
  if (looksLikeProductDemand(message) || budget.maxPrice || budget.minPrice) {
    return {
      action: 'SEARCH_PRODUCTS',
      query: message,
      ...budget,
      replyHint: 'Aapke request ke hisaab se yeh designs mil rahe hain:',
    };
  }

  for (const p of lastProducts) {
    if (lower.includes(p.name.toLowerCase()) || (p.sku && lower.includes(p.sku.toLowerCase()))) {
      return {
        action: 'ADD_TO_CART',
        targetProductName: p.name,
        targetProductCode: p.code,
        quantity: qty || 1,
      };
    }
  }

  return { action: 'GENERAL' };
}

export async function classifyIntent(
  message: string,
  categories: string[],
  lastProducts: Product[],
  cartItems: Array<{ number: number; name: string; quantity: number }>,
  recentHistory: string,
  step: SessionStep,
  catalogProducts?: Product[]
): Promise<UserIntent> {
  // During guided checkout, keyword only
  if (
    step === 'CHECKOUT_SELECT' ||
    step === 'CHECKOUT_QTY' ||
    step === 'COLLECT_NAME' ||
    step === 'COLLECT_ADDRESS' ||
    step === 'COLLECT_PAYMENT' ||
    step === 'CONFIRM'
  ) {
    if (['hi', 'hii', 'hello', 'namaste', 'cancel', 'band karo', 'menu'].some((w) => message.toLowerCase().includes(w))) {
      if (message.toLowerCase().includes('cancel') || message.toLowerCase().includes('band')) {
        return { action: 'GENERAL' };
      }
      return { action: 'GREETING' };
    }
    if (message.toLowerCase().includes('checkout') || message.toLowerCase().includes('cart')) {
      return keywordIntent(message, categories, lastProducts, step);
    }
    return { action: 'GENERAL' };
  }

  // Fast path for more/pagination without LLM
  if (/^(more|aur|next|aur dikhao)$/i.test(message.trim())) {
    return { action: 'MORE' };
  }

  const llm = getOpenAiLlm();
  if (!llm) {
    return keywordIntent(message, categories, lastProducts, step);
  }

  const catalog = (catalogProducts || lastProducts).slice(0, 40).map((p) => ({
    code: p.code,
    sku: p.sku,
    name: p.name,
    price: p.price,
    stock: p.inventory,
    category: p.category,
    tags: p.tags,
  }));

  try {
    const prompt = `You are the sales planner for ${shopName()}, a single Indian fashion WhatsApp shop.
Customers speak Hinglish. You ONLY return valid JSON — never invent products not in the catalog.

Actions (pick ONE primary):
GREETING | SHOW_CATALOG | SEARCH_PRODUCTS | BROWSE_CATEGORY | LOOKUP_PRODUCT | STOCK_QUERY | SHOP_INFO | ADD_TO_CART | REMOVE_FROM_CART | VIEW_CART | CHECKOUT | MORE | GENERAL

JSON fields:
action, query?, maxPrice?, minPrice?, targetCategory?, targetProductName?, targetProductCode?, targetProductNumber?, targetProductNumbers?, quantity?, replyHint?

Rules:
- hi/hello/namaste/menu → GREETING
- catalog / saare products / full collection → SHOW_CATALOG
- natural wants (budget, color, wedding, "mujhe kurta chahiye", "2000 under") → SEARCH_PRODUCTS with query + maxPrice if any
- exact category word only → BROWSE_CATEGORY
- code/SKU alone → LOOKUP_PRODUCT; "kitne ka / stock" → STOCK_QUERY
- delivery/COD/UPI/return → SHOP_INFO
- buy/add/"pehle wala"/item number → ADD_TO_CART with quantity
- more/aur/next page → MORE
- checkout/order → CHECKOUT
- cart → VIEW_CART
replyHint: short warm Hinglish line (max 1 sentence) opening product carousel — never invent prices

Categories: ${JSON.stringify(categories)}
Full catalog (truth): ${JSON.stringify(catalog)}
Last shown (numbers 1..n): ${JSON.stringify(lastProducts.map((p, i) => ({ n: i + 1, code: p.code, name: p.name })))}
Cart: ${JSON.stringify(cartItems)}
Step: ${step}
Shop facts:
${getShopFactsBlock()}
History:
${recentHistory}`;

    const res = await llm.invoke([
      new SystemMessage(prompt),
      new HumanMessage(`Customer: "${message}"`),
    ]);

    const content = res.content.toString().trim();
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as UserIntent;
      // Merge keyword budget if LLM missed
      const budget = parseBudget(message);
      if (budget.maxPrice && !parsed.maxPrice) parsed.maxPrice = budget.maxPrice;
      if (budget.minPrice && !parsed.minPrice) parsed.minPrice = budget.minPrice;
      const q = parseQuantity(message);
      if (q && !parsed.quantity) parsed.quantity = q;
      const ord = parseOrdinal(message);
      if (ord && parsed.action === 'ADD_TO_CART' && !parsed.targetProductNumber) {
        parsed.targetProductNumber = ord;
      }
      return parsed;
    }
  } catch (err) {
    console.error('[INTENT CLASSIFIER]', err);
  }

  return keywordIntent(message, categories, lastProducts, step);
}

/** Format product list for LLM general replies */
export function catalogSnippet(products: Product[], limit = 12): string {
  return products
    .slice(0, limit)
    .map(
      (p) =>
        `${p.code} | ${p.sku || '-'} | ${p.name} | ${formatInr(p.price)} | stock ${p.inventory} | ${p.category}`
    )
    .join('\n');
}
