import { StateGraph, Annotation, END, START } from '@langchain/langgraph';
import { ChatOpenAI } from '@langchain/openai';
import { SystemMessage, HumanMessage } from '@langchain/core/messages';
import { db } from '../db';
import type { Product } from '@prisma/client';

// Define Agent State Schema using LangGraph Annotation
export const AgentStateAnnotation = Annotation.Root({
  phone: Annotation<string>(),
  incomingMessage: Annotation<string>(),
  step: Annotation<'WELCOME' | 'PREFERENCE' | 'RECOMMEND' | 'CART' | 'CHECKOUT'>(),
  userPreference: Annotation<{ category?: string; budget?: string; notes?: string }>({
    reducer: (x, y) => ({ ...x, ...y }),
    default: () => ({}),
  }),
  selectedProducts: Annotation<Product[]>({
    reducer: (x, y) => (y.length > 0 ? y : x),
    default: () => [],
  }),
  cartSummary: Annotation<{ count: number; total: number }>(),
  reply: Annotation<string>(),
});

type AgentState = typeof AgentStateAnnotation.State;

// Initialize OpenAI model if valid key is provided
const getOpenAiLlm = () => {
  const apiKey = (process.env.OPENAI_API_KEY || '').trim();
  const isValid = apiKey && !apiKey.includes('sample') && !apiKey.includes('your_') && apiKey.startsWith('sk-');
  return isValid
    ? new ChatOpenAI({
        openAIApiKey: apiKey,
        modelName: 'gpt-4o-mini',
        temperature: 0.7,
      })
    : null;
};

const llm = getOpenAiLlm();

// NODE 1: Welcome & Greeting Handler
async function welcomeNode(state: AgentState) {
  const phone = state.phone;

  try {
    await db.customerPreference.findUnique({ where: { phone } });
  } catch (e) {
    console.error('Error fetching preference:', e);
  }

  const products = await db.product.findMany({ where: { isAvailable: true } });
  const categories = Array.from(new Set(products.map((p) => p.category)));

  if (llm) {
    try {
      const aiResponse = await llm.invoke([
        new SystemMessage(
          `You are the official AI Shopping Assistant for a WhatsApp E-Commerce store.
Greet the customer warmly and invite them to explore our store.
Available categories: ${categories.map((c, i) => `${i + 1}. ${c}`).join(', ')}.
Keep your message friendly, structured, formatted for WhatsApp (*bold*, emojis), and prompt the user for their preference or budget.`
        ),
        new HumanMessage(`Customer said: "${state.incomingMessage}"`),
      ]);

      return {
        step: 'PREFERENCE' as const,
        reply: aiResponse.content.toString(),
      };
    } catch (err) {
      console.error('[OPENAI WELCOME ERROR]', err);
    }
  }

  const categoryListText = categories.map((cat, i) => `${i + 1}. *${cat}*`).join('\n');
  return {
    step: 'PREFERENCE' as const,
    reply: `👋 *Welcome to WhatsApp Shop!* 🛍️\n\nHow can I help you today? Available categories:\n\n${categoryListText}\n\nTell me what you are looking for!`,
  };
}

// NODE 2: Customer Preference & Product Recommendation Engine
async function preferenceAndRecommendNode(state: AgentState) {
  const text = state.incomingMessage;
  const phone = state.phone;
  const products = await db.product.findMany({ where: { isAvailable: true } });

  let selectedCategory = '';
  const lowerText = text.toLowerCase();

  for (const prod of products) {
    if (lowerText.includes(prod.category.toLowerCase())) {
      selectedCategory = prod.category;
      break;
    }
  }

  const num = parseInt(text.trim(), 10);
  const categories = Array.from(new Set(products.map((p) => p.category)));
  if (!isNaN(num) && num >= 1 && num <= categories.length) {
    selectedCategory = categories[num - 1];
  }

  if (!selectedCategory) {
    selectedCategory = categories[0] || 'Clothing';
  }

  try {
    await db.customerPreference.upsert({
      where: { phone },
      create: { phone, preferredCategory: selectedCategory, notes: text },
      update: { preferredCategory: selectedCategory, notes: text, lastInteraction: new Date() },
    });
  } catch (err) {
    console.error('Failed to save preference to DB:', err);
  }

  const categoryProducts = products.filter(
    (p) => p.category.toLowerCase() === selectedCategory.toLowerCase() && p.isAvailable
  );

  const crossSellProducts = products
    .filter((p) => p.category.toLowerCase() !== selectedCategory.toLowerCase() && p.isAvailable)
    .slice(0, 1);

  if (llm) {
    try {
      const aiResponse = await llm.invoke([
        new SystemMessage(
          `You are an expert AI sales agent for WhatsApp Shop.
Format your response cleanly using WhatsApp markdown (*bold*, _italic_, emojis).
Display ALL products provided below in the category "${selectedCategory}" with their exact Name, Price, and Stock.
Instruct the buyer clearly: "Reply with 'Buy [Product Name]' or 'Add [Product Name]' to add to your cart!"
Do not ask follow-up questions about subcategories (like Men's/Women's). Directly present the items!`
        ),
        new HumanMessage(
          `Customer message: "${text}".
Category Selected: ${selectedCategory}.
Available Products: ${JSON.stringify(
            categoryProducts.map((p, i) => ({
              number: i + 1,
              name: p.name,
              price: `$${p.price.toFixed(2)}`,
              inventory: p.inventory,
              description: p.description,
            }))
          )}
Cross-sell Addon: ${JSON.stringify(
            crossSellProducts.map((cs) => ({
              name: cs.name,
              price: `$${cs.price.toFixed(2)}`,
              description: cs.description,
            }))
          )}`
        ),
      ]);

      return {
        step: 'RECOMMEND' as const,
        userPreference: { category: selectedCategory, notes: text },
        selectedProducts: categoryProducts,
        reply: aiResponse.content.toString(),
      };
    } catch (err) {
      console.error('[OPENAI RECOMMEND ERROR]', err);
    }
  }

  const productCardsText = categoryProducts
    .map(
      (p, i) =>
        `*${i + 1}. ${p.name}*\n💰 Price: *$${p.price.toFixed(2)}*\n📦 Stock: ${p.inventory} available\n📝 ${p.description}\n`
    )
    .join('\n');

  return {
    step: 'RECOMMEND' as const,
    userPreference: { category: selectedCategory, notes: text },
    selectedProducts: categoryProducts,
    reply: `✨ *Top Recommendations for ${selectedCategory}:*\n\n${productCardsText}\n🛒 Reply *"Buy [Product Name]"* to add to cart!`,
  };
}

// NODE 3: Cart Manager Node
async function cartManagerNode(state: AgentState) {
  const text = state.incomingMessage.toLowerCase().trim();
  const phone = state.phone;
  const products = await db.product.findMany({ where: { isAvailable: true } });

  let targetProduct: Product | undefined;

  // Search product by exact/partial name match
  targetProduct = products.find((p) => text.includes(p.name.toLowerCase()));

  // Match "buy 1", "add 1", "item 1" if available in selectedProducts
  if (!targetProduct) {
    if (text.includes('1') && state.selectedProducts.length >= 1) {
      targetProduct = state.selectedProducts[0];
    } else if (text.includes('2') && state.selectedProducts.length >= 2) {
      targetProduct = state.selectedProducts[1];
    } else if (text.includes('3') && state.selectedProducts.length >= 3) {
      targetProduct = state.selectedProducts[2];
    }
  }

  if (!targetProduct) {
    targetProduct = state.selectedProducts[0] || products[0];
  }

  if (!targetProduct) {
    return {
      step: 'CART' as const,
      cartSummary: { count: 0, total: 0 },
      reply: 'No product matched your request. Please specify the product name.',
    };
  }

  let cart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
  if (!cart) {
    cart = await db.cart.create({
      data: { phone, status: 'ACTIVE', totalAmount: 0 },
      include: { items: true },
    });
  }

  const existingItem = cart.items.find((item) => item.productId === targetProduct!.id);
  if (existingItem) {
    await db.cartItem.update({
      where: { id: existingItem.id },
      data: { quantity: existingItem.quantity + 1 },
    });
  } else {
    await db.cartItem.create({
      data: {
        cartId: cart.id,
        productId: targetProduct.id,
        name: targetProduct.name,
        price: targetProduct.price,
        quantity: 1,
      },
    });
  }

  const updatedItems = await db.cartItem.findMany({ where: { cartId: cart.id } });
  const newTotal = updatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

  const updatedCart = await db.cart.update({
    where: { id: cart.id },
    data: { totalAmount: newTotal },
    include: { items: true },
  });

  if (llm) {
    try {
      const aiResponse = await llm.invoke([
        new SystemMessage(
          `You are an AI sales assistant. Confirm that the item was successfully added to cart.
Format with WhatsApp markdown (*bold*, emojis).
Present the cart items and total amount.
Prompt the buyer to reply "Checkout" or "Pay" to finish order.`
        ),
        new HumanMessage(
          `Added item: ${targetProduct.name} ($${targetProduct.price.toFixed(2)}).
Cart items: ${JSON.stringify(updatedCart.items.map((i) => ({ name: i.name, qty: i.quantity, price: i.price })))}.
Total Amount: $${newTotal.toFixed(2)}`
        ),
      ]);

      return {
        step: 'CART' as const,
        cartSummary: { count: updatedCart.items.length, total: newTotal },
        reply: aiResponse.content.toString(),
      };
    } catch (err) {
      console.error('[OPENAI CART ERROR]', err);
    }
  }

  const cartItemsText = updatedCart.items
    .map((item) => `• *${item.name}* (x${item.quantity}) - $${(item.price * item.quantity).toFixed(2)}`)
    .join('\n');

  return {
    step: 'CART' as const,
    cartSummary: { count: updatedCart.items.length, total: newTotal },
    reply: `✅ *Added to Cart!* 🛒\n\n${cartItemsText}\n\n💰 *Total:* *$${newTotal.toFixed(2)}*\n\n💳 Reply *"Checkout"* to order!`,
  };
}

// NODE 4: Checkout & Payment Node
async function checkoutNode(state: AgentState) {
  const phone = state.phone;
  const cart = await db.cart.findUnique({ where: { phone }, include: { items: true } });

  if (!cart || cart.items.length === 0) {
    return {
      step: 'WELCOME' as const,
      reply: 'Your cart is empty! Reply with "HII" to start shopping.',
    };
  }

  const orderNumber = `WS-${Math.floor(100000 + Math.random() * 900000)}`;

  const order = await db.order.create({
    data: {
      orderNumber,
      phone,
      customerName: 'WhatsApp Customer',
      items: JSON.stringify(cart.items),
      totalAmount: cart.totalAmount,
      paymentStatus: 'PENDING',
      orderStatus: 'NEW',
    },
  });

  await db.cart.delete({ where: { id: cart.id } });

  if (llm) {
    try {
      const aiResponse = await llm.invoke([
        new SystemMessage(
          `You are an AI checkout representative. Congratulate the customer on their order.
Include Order ID, total amount, items purchased, and available payment methods (UPI, Online link, COD).
Format using clean WhatsApp markdown.`
        ),
        new HumanMessage(
          `Order ID: ${order.orderNumber}. Phone: ${phone}. Items: ${JSON.stringify(cart.items.map((i) => ({ name: i.name, qty: i.quantity, total: i.price * i.quantity })))}. Total: $${cart.totalAmount.toFixed(2)}`
        ),
      ]);

      return {
        step: 'CHECKOUT' as const,
        reply: aiResponse.content.toString(),
      };
    } catch (err) {
      console.error('[OPENAI CHECKOUT ERROR]', err);
    }
  }

  const itemsText = cart.items
    .map((i) => `• ${i.name} (x${i.quantity}) - $${(i.price * i.quantity).toFixed(2)}`)
    .join('\n');

  return {
    step: 'CHECKOUT' as const,
    reply: `🎉 *Order Placed!* 📦\n\n🆔 *Order ID:* \`${order.orderNumber}\`\n📋 *Items:*\n${itemsText}\n\n💵 *Total:* *$${cart.totalAmount.toFixed(2)}*\n\n💳 Pay via UPI \`shop@upi\` or COD.`,
  };
}

interface UserIntent {
  action: 'GREETING' | 'BROWSE_CATEGORY' | 'ADD_TO_CART' | 'REMOVE_FROM_CART' | 'VIEW_CART' | 'CHECKOUT' | 'GENERAL';
  targetCategory?: string;
  targetProductNumber?: number;
  targetProductNumbers?: number[];
  targetProductName?: string;
}

// LLM Intent Classifier that understands English, Hindi, Hinglish, typos, and numeric context
async function classifyIntent(
  message: string,
  categories: string[],
  lastDisplayedProducts: Product[],
  currentCartItems: { number: number; name: string; price: number; quantity: number }[],
  recentHistory: string
): Promise<UserIntent> {
  if (!llm) {
    const lower = message.toLowerCase().trim();
    if (lower.includes('checkout') || lower.includes('pay') || lower.includes('order')) return { action: 'CHECKOUT' };
    if (lower.includes('cart') || lower.includes('card')) return { action: 'VIEW_CART' };
    if (lower.includes('nikal') || lower.includes('remove') || lower.includes('delete')) return { action: 'REMOVE_FROM_CART' };
    if (lower.includes('buy') || lower.includes('add')) return { action: 'ADD_TO_CART' };
    if (lower.includes('hi') || lower.includes('hello')) return { action: 'GREETING' };
    return { action: 'BROWSE_CATEGORY', targetCategory: categories[0] };
  }

  try {
    const prompt = `You are the NLU Intent Classifier & Context Resolver for a WhatsApp E-Commerce shop.
Analyze the user's incoming message in ANY language (English, Hindi, Hinglish, Spanish, etc.) considering recent conversation history.

Store Context:
- Store Categories: ${JSON.stringify(categories)}
- Currently Displayed Products (Option numbers 1 to N): ${JSON.stringify(
      lastDisplayedProducts.map((p, i) => ({ number: i + 1, name: p.name, category: p.category }))
    )}
- Items currently in user's Cart (Numbers 1 to N): ${JSON.stringify(currentCartItems)}
- Recent Conversation History:
${recentHistory}

Intent Classification Instructions:
1. GREETING: User greets ("hi", "hello", "namaste", "kaise ho", "start").
2. BROWSE_CATEGORY: User wants to browse/view products ("clothing", "kapde", "electronics", "1", "option 1" when starting).
3. ADD_TO_CART: User wants to buy/add an item ("2", "dusra wala", "ggfg", "buy 1", "add option 2", "hoodie le lo").
4. VIEW_CART: User wants to view/check their cart ("cart", "card dikhao", "show cart", "mera cart", "card", "what is in my cart"). NOTE: Handle common speech typos like "card dikhao" or "card" as VIEW_CART!
5. REMOVE_FROM_CART: User wants to delete/remove item(s) from cart ("1 aur 2 saman ko nikal do", "remove item 1", "cart se nikal do", "delete 2"). Set targetProductNumbers array.
6. CHECKOUT: User wants to pay/finish order ("checkout", "pay", "order kar do", "bil banao", "COD").
7. GENERAL: User asks general questions.

Respond ONLY with valid JSON in this format:
{"action": "GREETING" | "BROWSE_CATEGORY" | "ADD_TO_CART" | "REMOVE_FROM_CART" | "VIEW_CART" | "CHECKOUT" | "GENERAL", "targetCategory": "...", "targetProductNumber": 1, "targetProductNumbers": [1, 2], "targetProductName": "..."}`;

    const res = await llm.invoke([
      new SystemMessage(prompt),
      new HumanMessage(`User Message: "${message}"`),
    ]);

    const content = res.content.toString().trim();
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as UserIntent;
    }
  } catch (err) {
    console.error('[INTENT CLASSIFIER ERROR]', err);
  }

  return { action: 'BROWSE_CATEGORY', targetCategory: categories[0] };
}

// Process incoming WhatsApp message through LangGraph Workflow with LLM Intent Classification
export async function processWhatsAppMessage(phone: string, message: string): Promise<string> {
  try {
    // 1. Log INBOUND user message immediately to Neon DB so history is real-time
    try {
      await db.whatsAppLog.create({
        data: { phone, direction: 'INBOUND', message },
      });
    } catch {}

    const products = await db.product.findMany({ where: { isAvailable: true } });
    const categories = Array.from(new Set(products.map((p) => p.category)));

    // Fetch existing customer preference & active cart
    let existingPref = null;
    try {
      existingPref = await db.customerPreference.findUnique({ where: { phone } });
    } catch {}

    const cart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
    const currentCartItems = (cart?.items || []).map((item, idx) => ({
      number: idx + 1,
      id: item.id,
      name: item.name,
      price: item.price,
      quantity: item.quantity,
    }));

    // Fetch recent 10 messages from WhatsApp log history for full conversation memory
    let recentHistoryText = 'No prior messages.';
    try {
      const logs = await db.whatsAppLog.findMany({
        where: { phone },
        orderBy: { timestamp: 'desc' },
        take: 10,
      });
      recentHistoryText = logs
        .reverse()
        .map((l) => `${l.direction === 'INBOUND' ? 'Customer' : 'AI Assistant'}: ${l.message}`)
        .join('\n');
    } catch {}

    // Determine category products for context
    const currentCategory = existingPref?.preferredCategory || categories[0] || 'Clothing';
    const lastProducts = products.filter(
      (p) => p.category.toLowerCase() === currentCategory.toLowerCase() && p.isAvailable
    );

    // Classify intent using LLM with full history and cart context
    const intent = await classifyIntent(message, categories, lastProducts, currentCartItems, recentHistoryText);
    console.log(`[AGENT INTENT] Phone: ${phone} | Input: "${message}" | Action: ${intent.action}`, intent);

    let responseText = '';

    if (intent.action === 'GREETING') {
      if (llm) {
        const res = await llm.invoke([
          new SystemMessage(
            `You are the friendly AI Shopping Assistant for a WhatsApp Shop.
Greet the customer warmly in their language.
List the available categories: ${categories.map((c, i) => `${i + 1}. *${c}*`).join(', ')}.
Invite them to reply with a category name or number.
Recent Conversation History:
${recentHistoryText}`
          ),
          new HumanMessage(`Customer message: "${message}"`),
        ]);
        responseText = res.content.toString();
      } else {
        responseText = `👋 *Welcome to WhatsApp Shop!* 🛍️\n\nAvailable categories:\n${categories.map((c, i) => `${i + 1}. *${c}*`).join('\n')}\n\nReply with your preferred category!`;
      }
    } else if (intent.action === 'BROWSE_CATEGORY') {
      let selectedCat = intent.targetCategory;
      if (!selectedCat) {
        selectedCat = categories.find((c) => message.toLowerCase().includes(c.toLowerCase())) || categories[0];
      }

      try {
        await db.customerPreference.upsert({
          where: { phone },
          create: { phone, preferredCategory: selectedCat, notes: message },
          update: { preferredCategory: selectedCat, notes: message, lastInteraction: new Date() },
        });
      } catch {}

      const catProducts = products.filter(
        (p) => p.category.toLowerCase() === selectedCat!.toLowerCase() && p.isAvailable
      );

      if (llm) {
        const res = await llm.invoke([
          new SystemMessage(
            `You are an AI sales agent for WhatsApp Shop.
Format response with WhatsApp markdown (*bold*, emojis).
Present the products available in category "${selectedCat}":
${JSON.stringify(catProducts.map((p, i) => ({ optionNumber: i + 1, name: p.name, price: `$${p.price.toFixed(2)}`, stock: p.inventory, description: p.description })))}
Tell the user clearly: "Reply with the item number or name (e.g. '1' or '${catProducts[0]?.name || 'item'}') to add it to your cart!"
Recent Conversation History:
${recentHistoryText}`
          ),
          new HumanMessage(`Customer message: "${message}"`),
        ]);
        responseText = res.content.toString();
      } else {
        const cards = catProducts.map((p, i) => `*${i + 1}. ${p.name}* - $${p.price.toFixed(2)} (${p.description})`).join('\n');
        responseText = `✨ *Products in ${selectedCat}:*\n\n${cards}\n\n🛒 Reply with item number to add to cart!`;
      }
    } else if (intent.action === 'VIEW_CART') {
      const activeCart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
      if (!activeCart || activeCart.items.length === 0) {
        responseText = '🛒 *Your Shopping Cart is Empty!*\n\nReply with a category (e.g. *Clothing* or *Electronics*) to explore our products!';
      } else {
        const itemsText = activeCart.items
          .map((item, idx) => `${idx + 1}. *${item.name}* (x${item.quantity}) - *$${(item.price * item.quantity).toFixed(2)}*`)
          .join('\n');

        if (llm) {
          const res = await llm.invoke([
            new SystemMessage(
              `You are an AI assistant. Show the customer their current active cart items clearly with prices, quantities, and total amount.
Format cleanly with WhatsApp markdown (*bold*, emojis).
Prompt them to reply "Checkout" to place their order, or specify items to remove.
Recent Conversation History:
${recentHistoryText}`
            ),
            new HumanMessage(
              `Cart items:\n${itemsText}\nTotal Amount: $${activeCart.totalAmount.toFixed(2)}`
            ),
          ]);
          responseText = res.content.toString();
        } else {
          responseText = `🛒 *Your Cart Summary:*\n\n${itemsText}\n\n💰 *Total Amount:* *$${activeCart.totalAmount.toFixed(2)}*\n\n💳 Reply *"Checkout"* to place your order!`;
        }
      }
    } else if (intent.action === 'REMOVE_FROM_CART') {
      const activeCart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
      if (!activeCart || activeCart.items.length === 0) {
        responseText = 'Your cart is already empty!';
      } else {
        let itemsToRemove = activeCart.items;

        if (intent.targetProductNumbers && intent.targetProductNumbers.length > 0) {
          itemsToRemove = activeCart.items.filter((_, idx) => intent.targetProductNumbers!.includes(idx + 1));
        } else if (intent.targetProductNumber) {
          const target = activeCart.items[intent.targetProductNumber - 1];
          itemsToRemove = target ? [target] : [];
        } else if (intent.targetProductName) {
          itemsToRemove = activeCart.items.filter((i) => i.name.toLowerCase().includes(intent.targetProductName!.toLowerCase()));
        }

        if (itemsToRemove.length > 0) {
          for (const item of itemsToRemove) {
            await db.cartItem.delete({ where: { id: item.id } });
          }

          const remainingItems = await db.cartItem.findMany({ where: { cartId: activeCart.id } });
          const newTotal = remainingItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

          await db.cart.update({
            where: { id: activeCart.id },
            data: { totalAmount: newTotal },
          });

          const removedNames = itemsToRemove.map((i) => i.name).join(', ');

          if (llm) {
            const res = await llm.invoke([
              new SystemMessage(
                `You are an AI sales assistant. Confirm in the customer's language that item(s) "${removedNames}" were removed from their cart.
Show remaining cart items and new total amount: $${newTotal.toFixed(2)}.
Recent Conversation History:
${recentHistoryText}`
              ),
              new HumanMessage(`Customer message: "${message}"`),
            ]);
            responseText = res.content.toString();
          } else {
            responseText = `🗑️ *Removed:* ${removedNames}\n\n💰 *New Cart Total:* *$${newTotal.toFixed(2)}*`;
          }
        } else {
          responseText = 'Could not find the specified items to remove from your cart.';
        }
      }
    } else if (intent.action === 'ADD_TO_CART') {
      let targetProduct: Product | undefined;

      if (intent.targetProductNumber && lastProducts[intent.targetProductNumber - 1]) {
        targetProduct = lastProducts[intent.targetProductNumber - 1];
      } else if (intent.targetProductName) {
        targetProduct = products.find((p) => p.name.toLowerCase().includes(intent.targetProductName!.toLowerCase()));
      }

      if (!targetProduct) {
        const num = parseInt(message.trim(), 10);
        if (!isNaN(num) && lastProducts[num - 1]) {
          targetProduct = lastProducts[num - 1];
        } else {
          targetProduct = products.find((p) => message.toLowerCase().includes(p.name.toLowerCase())) || lastProducts[0] || products[0];
        }
      }

      if (!targetProduct) {
        return 'No product matched your selection. Please reply with the product name or number.';
      }

      let activeCart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
      if (!activeCart) {
        activeCart = await db.cart.create({
          data: { phone, status: 'ACTIVE', totalAmount: 0 },
          include: { items: true },
        });
      }

      const existingItem = activeCart.items.find((i) => i.productId === targetProduct!.id);
      if (existingItem) {
        await db.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: existingItem.quantity + 1 },
        });
      } else {
        await db.cartItem.create({
          data: {
            cartId: activeCart.id,
            productId: targetProduct.id,
            name: targetProduct.name,
            price: targetProduct.price,
            quantity: 1,
          },
        });
      }

      const updatedItems = await db.cartItem.findMany({ where: { cartId: activeCart.id } });
      const newTotal = updatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      const updatedCart = await db.cart.update({
        where: { id: activeCart.id },
        data: { totalAmount: newTotal },
        include: { items: true },
      });

      if (llm) {
        const res = await llm.invoke([
          new SystemMessage(
            `You are an AI sales assistant. Confirm that the item "${targetProduct.name}" was added to cart.
List cart items: ${JSON.stringify(updatedCart.items.map((i) => ({ name: i.name, qty: i.quantity, price: `$${i.price.toFixed(2)}` })))}.
Total: $${newTotal.toFixed(2)}.
Prompt the user in their language (English/Hindi/Hinglish) to reply "Checkout" or "Pay" to order.
Recent Conversation History:
${recentHistoryText}`
          ),
          new HumanMessage(`Customer message: "${message}"`),
        ]);
        responseText = res.content.toString();
      } else {
        const itemsList = updatedCart.items.map((i) => `• *${i.name}* (x${i.quantity}) - $${(i.price * i.quantity).toFixed(2)}`).join('\n');
        responseText = `✅ *Added to Cart!* 🛒\n\n${itemsList}\n\n💰 *Total:* *$${newTotal.toFixed(2)}*\n\n💳 Reply *"Checkout"* to order!`;
      }
    } else if (intent.action === 'CHECKOUT') {
      const activeCart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
      if (!activeCart || activeCart.items.length === 0) {
        return 'Your cart is empty! Reply with "HI" to view products.';
      }

      const orderNumber = `WS-${Math.floor(100000 + Math.random() * 900000)}`;
      const order = await db.order.create({
        data: {
          orderNumber,
          phone,
          customerName: 'WhatsApp Customer',
          items: JSON.stringify(activeCart.items),
          totalAmount: activeCart.totalAmount,
          paymentStatus: 'PENDING',
          orderStatus: 'NEW',
        },
      });

      await db.cart.delete({ where: { id: activeCart.id } });

      if (llm) {
        const res = await llm.invoke([
          new SystemMessage(
            `You are an AI checkout agent. Congratulate the buyer in their language.
Order ID: ${order.orderNumber}. Total: $${activeCart.totalAmount.toFixed(2)}.
Items: ${JSON.stringify(activeCart.items.map((i) => ({ name: i.name, qty: i.quantity })))}.
Provide payment options (UPI \`shop@upi\`, online link, COD).
Recent Conversation History:
${recentHistoryText}`
          ),
          new HumanMessage(`Customer message: "${message}"`),
        ]);
        responseText = res.content.toString();
      } else {
        const itemsList = activeCart.items.map((i) => `• ${i.name} (x${i.quantity})`).join('\n');
        responseText = `🎉 *Order Placed!* 📦\n\n🆔 *Order ID:* \`${order.orderNumber}\`\n📋 *Items:*\n${itemsList}\n\n💵 *Total:* *$${activeCart.totalAmount.toFixed(2)}*\n\n💳 Pay via UPI \`shop@upi\` or COD.`;
      }
    } else {
      if (llm) {
        const res = await llm.invoke([
          new SystemMessage(
            `You are an AI sales agent for a WhatsApp Shop. Answer the user's message naturally in their language and guide them back to our products or cart.
Recent Conversation History:
${recentHistoryText}`
          ),
          new HumanMessage(`Customer message: "${message}"`),
        ]);
        responseText = res.content.toString();
      } else {
        responseText = 'Thank you for messaging WhatsApp Shop! Reply "HI" to view categories.';
      }
    }

    // 2. Log OUTBOUND bot response to Neon DB
    try {
      await db.whatsAppLog.create({
        data: { phone, direction: 'OUTBOUND', message: responseText },
      });
    } catch {}

    return responseText;
  } catch (err) {
    console.error('[LANGGRAPH AGENT ERROR]', err);
    return 'Thank you! Reply "HI" to browse our catalog.';
  }
}
