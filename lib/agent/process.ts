import { db } from '@/lib/db';
import {
  getOpenAiLlm,
  classifyIntent,
  catalogSnippet,
  looksLikeProductDemand,
  parseBudget,
  parseOrdinal,
  parseQuantity,
} from './intents';
import { withPhoneLock } from './lock';
import {
  getOrCreateSession,
  parseContext,
  updateSession,
  type SessionContext,
  type SessionStep,
} from './session';
import {
  getFeaturedProducts,
  getProductsByCategory,
  productToMessages,
  resolveProduct,
  withLastShown,
  productsFromIds,
  searchProducts,
  getCatalogPage,
  CATALOG_PAGE_SIZE,
  moreHint,
} from './catalog';
import { addToCart, cartToMessages, getActiveCart, removeCartItems } from './cart';
import { handleCheckoutStep } from './checkout';
import { flattenMessages, type OutboundMessage } from './whatsapp';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { formatInr } from '@/lib/products';
import { getShopFactsBlock, shopInfoMessage, shopName } from './shop';
import type { ShopProduct } from '@/lib/products';
import type { UserIntent } from './intents';

type Product = ShopProduct;

const CHECKOUT_STEPS: SessionStep[] = [
  'CHECKOUT_SELECT',
  'CHECKOUT_QTY',
  'COLLECT_NAME',
  'COLLECT_ADDRESS',
  'COLLECT_PAYMENT',
  'CONFIRM',
];

async function logMessages(phone: string, direction: 'INBOUND' | 'OUTBOUND', text: string) {
  try {
    await db.whatsAppLog.create({
      data: { phone, direction, message: text },
    });
  } catch (e) {
    console.warn('[AGENT LOG]', e);
  }
}

export async function processWhatsAppMessage(
  phone: string,
  message: string
): Promise<OutboundMessage[]> {
  return withPhoneLock(phone, async () => {
    await logMessages(phone, 'INBOUND', message);

    try {
      const messages = await runAgent(phone, message.trim());
      await logMessages(phone, 'OUTBOUND', flattenMessages(messages));
      return messages;
    } catch (err) {
      console.error('[AGENT ERROR]', err);
      const fallback: OutboundMessage[] = [
        {
          type: 'text',
          body: 'Kuch technical issue aa gaya. *hi* ya *catalog* likh ke try karein. 🙏',
        },
      ];
      await logMessages(phone, 'OUTBOUND', flattenMessages(fallback));
      return fallback;
    }
  });
}

export async function processWhatsAppMessageText(phone: string, message: string): Promise<string> {
  const msgs = await processWhatsAppMessage(phone, message);
  return flattenMessages(msgs);
}

function totalMatches(
  pool: Product[],
  opts: { query?: string; maxPrice?: number; minPrice?: number; category?: string }
): number {
  return searchProducts({ ...opts, pool, limit: 500, offset: 0 }).length;
}

async function showSearchPage(
  phone: string,
  context: SessionContext,
  pool: Product[],
  opts: {
    query?: string;
    maxPrice?: number;
    minPrice?: number;
    category?: string;
    offset: number;
    replyHint?: string;
    mode: 'catalog' | 'search' | 'category';
  }
): Promise<OutboundMessage[]> {
  if (opts.mode === 'catalog' && !opts.query && !opts.category && opts.maxPrice === undefined) {
    const { page, total, hasMore } = getCatalogPage(pool, opts.offset, CATALOG_PAGE_SIZE);
    const intro =
      (opts.replyHint ||
        `✨ *${shopName()}* — full catalog (page ${Math.floor(opts.offset / CATALOG_PAGE_SIZE) + 1})`) +
      `\n_${total} in-stock designs_` +
      moreHint(hasMore);

    const nextCtx = await withLastShown(context, page, {
      catalogOffset: opts.offset + page.length,
      lastSearch: { mode: 'catalog' },
    });
    await updateSession(phone, 'BROWSE', nextCtx);
    return productToMessages(page, intro);
  }

  const page = searchProducts({
    pool,
    query: opts.query,
    maxPrice: opts.maxPrice,
    minPrice: opts.minPrice,
    category: opts.category,
    offset: opts.offset,
    limit: CATALOG_PAGE_SIZE,
  });
  const total = totalMatches(pool, opts);
  const hasMore = opts.offset + page.length < total;

  const introBase =
    opts.replyHint ||
    (opts.category
      ? `✨ *${opts.category}* collection`
      : '🔍 Aapke words se match hote huye designs:');

  const budgetBit =
    opts.maxPrice !== undefined ? ` (budget ≤ ${formatInr(opts.maxPrice)})` : '';

  const intro =
    `${introBase}${budgetBit}\n_${total} match, showing ${opts.offset + 1}–${opts.offset + page.length}_` +
    moreHint(hasMore);

  const nextCtx = await withLastShown(context, page, {
    catalogOffset: opts.offset + page.length,
    lastSearch: {
      mode: opts.mode,
      query: opts.query,
      maxPrice: opts.maxPrice,
      minPrice: opts.minPrice,
      category: opts.category,
    },
  });
  await updateSession(phone, 'BROWSE', nextCtx);

  if (page.length === 0) {
    const featured = await getFeaturedProducts(2);
    const fbCtx = await withLastShown(context, featured, {
      catalogOffset: 0,
      lastSearch: { mode: 'catalog' },
    });
    await updateSession(phone, 'BROWSE', fbCtx);
    return productToMessages(
      featured,
      'Exact match nahi mila — yeh popular picks try karein, ya *catalog* / naya budget bataiye:'
    );
  }

  return productToMessages(page, intro);
}

async function handleMore(
  phone: string,
  context: SessionContext,
  pool: Product[]
): Promise<OutboundMessage[]> {
  const ls = context.lastSearch;
  const offset = context.catalogOffset || 0;

  if (!ls || ls.mode === 'catalog') {
    return showSearchPage(phone, context, pool, {
      offset,
      mode: 'catalog',
      replyHint: 'Aur designs 👇',
    });
  }

  return showSearchPage(phone, context, pool, {
    offset,
    mode: ls.mode || 'search',
    query: ls.query,
    maxPrice: ls.maxPrice,
    minPrice: ls.minPrice,
    category: ls.category,
    replyHint: 'Aur options 👇',
  });
}

async function resolveAddTarget(
  intent: UserIntent,
  message: string,
  lastShown: Product[],
  products: Product[]
): Promise<Product | null> {
  const ordinal = parseOrdinal(message) || intent.targetProductNumber;

  let target = await resolveProduct({
    code: intent.targetProductCode,
    name: intent.targetProductName,
    number: ordinal,
    lastShown: lastShown.length ? lastShown : products,
    all: products,
  });

  if (!target) {
    target = await resolveProduct({
      code: message.trim().toUpperCase().replace(/^(add|buy)\s+/i, ''),
      lastShown,
      all: products,
    });
  }

  if (!target && lastShown.length === 1) {
    target = lastShown[0];
  }

  return target;
}

async function runAgent(phone: string, message: string): Promise<OutboundMessage[]> {
  const session = await getOrCreateSession(phone);
  const step = session.step as SessionStep;
  let context = parseContext(session.context);

  const products = (await db.product.findMany({
    where: { isAvailable: true },
    orderBy: { name: 'asc' },
  })) as Product[];
  const categories = Array.from(new Set(products.map((p) => p.category)));
  const lastShown = productsFromIds(products, context.lastShownProductIds);

  const cart = await getActiveCart(phone);
  const currentCartItems = (cart?.items || []).map((item, idx) => ({
    number: idx + 1,
    id: item.id,
    name: item.name,
    price: item.price,
    quantity: item.quantity,
  }));

  let recentHistory = 'No prior messages.';
  try {
    const logs = await db.whatsAppLog.findMany({
      where: { phone },
      orderBy: { timestamp: 'desc' },
      take: 10,
    });
    recentHistory = logs
      .reverse()
      .map((l) => `${l.direction === 'INBOUND' ? 'Customer' : 'Shop'}: ${l.message.slice(0, 200)}`)
      .join('\n');
  } catch {
    /* ignore */
  }

  if (CHECKOUT_STEPS.includes(step)) {
    const result = await handleCheckoutStep(phone, message, step, context);
    return result.messages;
  }

  const intent = await classifyIntent(
    message,
    categories,
    lastShown.length ? lastShown : products.slice(0, 10),
    currentCartItems,
    recentHistory,
    step,
    products
  );

  console.log(`[AGENT] ${phone} step=${step} intent=${intent.action}`, intent);

  // ── MORE (pagination) ──
  if (intent.action === 'MORE') {
    return handleMore(phone, context, products);
  }

  // ── GREETING ──
  if (intent.action === 'GREETING') {
    const featured = await getFeaturedProducts(2);
    context = await withLastShown(context, featured, {
      catalogOffset: 0,
      lastSearch: { mode: 'catalog' },
    });
    await updateSession(phone, 'BROWSE', context);

    const cats = categories.map((c, i) => `${i + 1}. *${c}*`).join('\n');
    const intro = `🙏 *Namaste!* ${shopName()} me aapka swagat hai!

Main aapki personal shopping assistant hoon — bilkul natural language me baat kijiye.

*Examples:*
• _"catalog dikhao"_
• _"2000 ke under red kurta"_
• _"wedding ke liye kuch chahiye"_
• product code: *P-0001* / *KURTA-001*

*Categories:*
${cats}

_Poora catalog: *catalog* | Cart: *cart* | Order: *checkout*_

Neeche 2 latest designs:`;

    return productToMessages(featured, intro);
  }

  // ── SHOW_CATALOG ──
  if (intent.action === 'SHOW_CATALOG') {
    return showSearchPage(phone, context, products, {
      offset: 0,
      mode: 'catalog',
      maxPrice: intent.maxPrice,
      minPrice: intent.minPrice,
      replyHint: intent.replyHint || `🛍 *${shopName()}* full catalog`,
    });
  }

  // ── SEARCH_PRODUCTS ──
  if (intent.action === 'SEARCH_PRODUCTS') {
    const budget = parseBudget(message);
    return showSearchPage(phone, context, products, {
      offset: 0,
      mode: 'search',
      query: intent.query || message,
      maxPrice: intent.maxPrice ?? budget.maxPrice,
      minPrice: intent.minPrice ?? budget.minPrice,
      category: intent.targetCategory,
      replyHint: intent.replyHint,
    });
  }

  // ── BROWSE_CATEGORY ──
  if (intent.action === 'BROWSE_CATEGORY') {
    let cat = intent.targetCategory;
    if (!cat) {
      const num = parseInt(message.trim(), 10);
      if (!isNaN(num) && categories[num - 1]) cat = categories[num - 1];
      else
        cat =
          categories.find((c) => message.toLowerCase().includes(c.toLowerCase())) || categories[0];
    }

    try {
      await db.customerPreference.upsert({
        where: { phone },
        create: { phone, preferredCategory: cat, notes: message },
        update: { preferredCategory: cat, notes: message, lastInteraction: new Date() },
      });
    } catch {
      /* ignore */
    }

    const catProducts = await getProductsByCategory(cat!);
    return showSearchPage(phone, context, catProducts.length ? catProducts : products, {
      offset: 0,
      mode: 'category',
      category: cat,
      query: undefined,
      maxPrice: intent.maxPrice,
      replyHint: intent.replyHint || `✨ *${cat}* collection`,
    });
  }

  // ── LOOKUP / STOCK ──
  if (intent.action === 'LOOKUP_PRODUCT' || intent.action === 'STOCK_QUERY') {
    const product: Product | null = await resolveProduct({
      code: intent.targetProductCode,
      name: intent.targetProductName || intent.query,
      number: intent.targetProductNumber,
      lastShown,
      all: products,
    });

    if (!product) {
      return showSearchPage(phone, context, products, {
        offset: 0,
        mode: 'search',
        query: intent.targetProductCode || intent.query || message,
        replyHint: 'Exact code nahi mila — related options:',
      });
    }

    context = await withLastShown(context, [product]);
    await updateSession(phone, 'BROWSE', context);

    const productCode = product.code;
    const productSku = product.sku;
    const stockLine =
      product.inventory > 0
        ? `✅ Stock me hai — *${product.inventory}* pieces`
        : '❌ Abhi stock me nahi';

    const intro =
      intent.action === 'STOCK_QUERY'
        ? `📦 *${product.name}*\n${stockLine}\n💰 ${formatInr(product.price)}\n🆔 ${productCode}${productSku ? ` / ${productSku}` : ''}\n\n_Add: *add ${productCode}*_`
        : `📦 *Product details*\n${stockLine}\n_Add: *add ${productCode}* | Catalog: *catalog*_`;

    return productToMessages([product], intro);
  }

  // ── SHOP_INFO ──
  if (intent.action === 'SHOP_INFO') {
    return [{ type: 'text', body: shopInfoMessage() }];
  }

  // ── VIEW_CART ──
  if (intent.action === 'VIEW_CART') {
    const active = await getActiveCart(phone);
    await updateSession(phone, 'CART', context);
    return cartToMessages(active?.items || [], active?.totalAmount || 0);
  }

  // ── REMOVE ──
  if (intent.action === 'REMOVE_FROM_CART') {
    const nums =
      intent.targetProductNumbers ||
      (intent.targetProductNumber ? [intent.targetProductNumber] : []);
    if (nums.length === 0) {
      return [{ type: 'text', body: 'Kaunsa remove karein? Example: *remove 1*' }];
    }
    const result = await removeCartItems(phone, nums);
    const active = await getActiveCart(phone);
    return [
      { type: 'text', body: result.message },
      ...cartToMessages(active?.items || [], active?.totalAmount || 0),
    ];
  }

  // ── ADD_TO_CART ──
  if (intent.action === 'ADD_TO_CART') {
    const target = await resolveAddTarget(intent, message, lastShown, products);

    if (!target) {
      return [
        {
          type: 'text',
          body: 'Kaunsa product add karein? Number (*1*), code (*P-0001*), ya pehle *catalog* dekh ke number bhejein.',
        },
      ];
    }

    const qty =
      (intent.quantity && intent.quantity > 0 ? intent.quantity : undefined) ||
      parseQuantity(message) ||
      1;
    const result = await addToCart(phone, target, qty);
    const lines: OutboundMessage[] = [{ type: 'text', body: result.message }];
    if (result.cart) {
      lines.push(...cartToMessages(result.cart.items, result.cart.totalAmount));
      lines.push({
        type: 'text',
        body: '_Checkout: *checkout* | Aur shopping: *catalog*_',
      });
    }
    await updateSession(phone, 'CART', context);
    return lines;
  }

  // ── CHECKOUT ──
  if (intent.action === 'CHECKOUT') {
    const result = await handleCheckoutStep(phone, message, 'IDLE', context);
    return result.messages;
  }

  // ── GENERAL — sales chat + soft product attach ──
  if (looksLikeProductDemand(message)) {
    return showSearchPage(phone, context, products, {
      offset: 0,
      mode: 'search',
      query: message,
      ...parseBudget(message),
      replyHint: intent.replyHint || 'Samajh gayi — yeh look try karein:',
    });
  }

  const llm = getOpenAiLlm();
  if (llm) {
    try {
      const res = await llm.invoke([
        new SystemMessage(
          `You are the warm Hinglish shopping assistant for ${shopName()}.
You bridge the customer and the shop owner — helpful, concise, never invent products.
Only mention products from the catalog list. Prices INR.
Suggest *catalog*, codes, natural search phrases, *cart*, *checkout*.
WhatsApp markdown (*bold*). Max 6 lines.

Shop facts:
${getShopFactsBlock()}

Catalog:
${catalogSnippet(products, 20)}`
        ),
        new HumanMessage(`History:\n${recentHistory}\n\nCustomer: ${message}`),
      ]);

      const text = res.content.toString();
      const out: OutboundMessage[] = [{ type: 'text', body: text }];

      // Attach up to 3 related products if message soft-matches catalog
      const soft = searchProducts({
        pool: products,
        query: message,
        limit: 3,
        offset: 0,
      });
      if (soft.length > 0 && soft.length <= 3) {
        // only attach if score path found something meaningful (tokens matched)
        const featuredish = soft;
        context = await withLastShown(context, featuredish);
        await updateSession(phone, 'BROWSE', context);
        out.push(...productToMessages(featuredish, 'Agar interested ho toh yeh bhi dekh lo:'));
      } else {
        await updateSession(phone, step === 'IDLE' ? 'IDLE' : step, context);
      }

      return out;
    } catch (e) {
      console.error('[GENERAL LLM]', e);
    }
  }

  // Keyword fallback: offer catalog entry
  return [
    {
      type: 'text',
      body: `Main yahaan ${shopName()} ki shopping help ke liye hoon 🛍️

• *catalog* — saare products
• Natural: _"wedding ke liye 5000 under"_
• Code: *P-0001* · *cart* · *checkout*

Kya dekhna hai aaj?`,
    },
  ];
}
