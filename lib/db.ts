import { PrismaClient } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var prismaGlobal: PrismaClient | undefined;
}

export const db = globalThis.prismaGlobal ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.prismaGlobal = db;
}

// In-Memory Data Store Fallback for quick demonstration when Neon DB URL is pending
export interface LocalProduct {
  id: string;
  name: string;
  description: string;
  price: number;
  inventory: number;
  category: string;
  imageUrl: string;
  tags: string;
  isAvailable: boolean;
  createdAt: Date;
}

export interface LocalPreference {
  id: string;
  phone: string;
  name?: string;
  preferredCategory?: string;
  budgetRange?: string;
  preferredStyle?: string;
  notes?: string;
  lastInteraction: Date;
}

export interface LocalCartItem {
  id: string;
  productId: string;
  name: string;
  price: number;
  quantity: number;
}

export interface LocalCart {
  id: string;
  phone: string;
  totalAmount: number;
  status: string;
  items: LocalCartItem[];
}

export interface LocalOrder {
  id: string;
  orderNumber: string;
  phone: string;
  customerName?: string;
  items: string;
  totalAmount: number;
  paymentStatus: string;
  orderStatus: string;
  createdAt: Date;
}

// Hybrid Store connecting Prisma Neon DB with graceful fallback
class MockDatabaseStore {
  products: LocalProduct[] = [
    {
      id: 'prod-1',
      name: 'Modern Oversized Hoodie',
      description: 'Ultra-soft heavyweight fleece hoodie with relaxed boxy fit.',
      price: 49.99,
      inventory: 25,
      category: 'Clothing',
      imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80',
      tags: 'hoodie, streetwear, winter',
      isAvailable: true,
      createdAt: new Date(),
    },
    {
      id: 'prod-2',
      name: 'Wireless Noise-Canceling Earbuds',
      description: 'Crystal clear sound with active noise cancellation and 24h battery life.',
      price: 89.99,
      inventory: 14,
      category: 'Electronics',
      imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80',
      tags: 'audio, bluetooth, wireless',
      isAvailable: true,
      createdAt: new Date(),
    },
    {
      id: 'prod-3',
      name: 'Minimalist Leather Watch',
      description: 'Genuine Italian leather strap with scratch-resistant sapphire glass.',
      price: 119.50,
      inventory: 8,
      category: 'Accessories',
      imageUrl: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80',
      tags: 'watch, leather, premium',
      isAvailable: true,
      createdAt: new Date(),
    },
    {
      id: 'prod-4',
      name: 'Organic Matcha Green Tea Powder',
      description: '100% Ceremonial grade Japanese matcha powder for daily energy.',
      price: 24.99,
      inventory: 40,
      category: 'Beverages',
      imageUrl: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=600&q=80',
      tags: 'tea, matcha, organic, health',
      isAvailable: true,
      createdAt: new Date(),
    },
    {
      id: 'prod-5',
      name: 'Ergonomic Mechanical Keyboard',
      description: 'Tactile hot-swappable switches with customizable RGB backlighting.',
      price: 129.99,
      inventory: 10,
      category: 'Electronics',
      imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
      tags: 'keyboard, tech, mechanical',
      isAvailable: true,
      createdAt: new Date(),
    },
  ];

  preferences: Map<string, LocalPreference> = new Map();
  carts: Map<string, LocalCart> = new Map();
  orders: LocalOrder[] = [];
  adminUser = {
    email: 'admin@shop.com',
    passwordHash: '$2a$10$7v8h71g7n86v6g66v6v6v.7v8h71g7n86v6g66v6v6v',
    otpCode: null as string | null,
    otpExpiresAt: null as Date | null,
  };

  async getProducts() {
    try {
      const dbProducts = await db.product.findMany({ orderBy: { createdAt: 'desc' } });
      if (dbProducts && dbProducts.length > 0) return dbProducts;
      return this.products;
    } catch {
      return this.products;
    }
  }

  async getProductById(id: string) {
    try {
      const product = await db.product.findUnique({ where: { id } });
      if (product) return product;
      return this.products.find((p) => p.id === id) || null;
    } catch {
      return this.products.find((p) => p.id === id) || null;
    }
  }

  async addProduct(data: Omit<LocalProduct, 'id' | 'createdAt'>) {
    try {
      return await db.product.create({ data });
    } catch {
      const newProd: LocalProduct = {
        ...data,
        id: `prod-${Date.now()}`,
        createdAt: new Date(),
      };
      this.products.unshift(newProd);
      return newProd;
    }
  }

  async updateProduct(id: string, data: Partial<LocalProduct>) {
    try {
      return await db.product.update({ where: { id }, data });
    } catch {
      const idx = this.products.findIndex((p) => p.id === id);
      if (idx !== -1) {
        this.products[idx] = { ...this.products[idx], ...data };
        return this.products[idx];
      }
      return null;
    }
  }

  async deleteProduct(id: string) {
    try {
      return await db.product.delete({ where: { id } });
    } catch {
      this.products = this.products.filter((p) => p.id !== id);
      return true;
    }
  }

  async getPreference(phone: string) {
    try {
      return await db.customerPreference.findUnique({ where: { phone } });
    } catch {
      return this.preferences.get(phone) || null;
    }
  }

  async savePreference(phone: string, data: Partial<LocalPreference>) {
    try {
      return await db.customerPreference.upsert({
        where: { phone },
        create: { phone, ...data },
        update: { ...data, lastInteraction: new Date() },
      });
    } catch {
      const existing = this.preferences.get(phone) || {
        id: `pref-${Date.now()}`,
        phone,
        lastInteraction: new Date(),
      };
      const updated = { ...existing, ...data, lastInteraction: new Date() };
      this.preferences.set(phone, updated);
      return updated;
    }
  }

  async getCart(phone: string) {
    try {
      return await db.cart.findUnique({ where: { phone }, include: { items: true } });
    } catch {
      return (
        this.carts.get(phone) || {
          id: `cart-${phone}`,
          phone,
          totalAmount: 0,
          status: 'ACTIVE',
          items: [],
        }
      );
    }
  }

  async addToCart(phone: string, productId: string, quantity = 1) {
    const product = await this.getProductById(productId);
    if (!product) return null;

    try {
      let cart = await db.cart.findUnique({ where: { phone }, include: { items: true } });
      if (!cart) {
        cart = await db.cart.create({
          data: { phone, status: 'ACTIVE', totalAmount: 0 },
          include: { items: true },
        });
      }

      const existingItem = cart.items.find((item) => item.productId === productId);
      if (existingItem) {
        await db.cartItem.update({
          where: { id: existingItem.id },
          data: { quantity: existingItem.quantity + quantity },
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

      const updatedItems = await db.cartItem.findMany({ where: { cartId: cart.id } });
      const newTotal = updatedItems.reduce((sum, item) => sum + item.price * item.quantity, 0);

      return await db.cart.update({
        where: { id: cart.id },
        data: { totalAmount: newTotal },
        include: { items: true },
      });
    } catch {
      let cart = this.carts.get(phone);
      if (!cart) {
        cart = { id: `cart-${Date.now()}`, phone, totalAmount: 0, status: 'ACTIVE', items: [] };
      }

      const itemIdx = cart.items.findIndex((item) => item.productId === productId);
      if (itemIdx !== -1) {
        cart.items[itemIdx].quantity += quantity;
      } else {
        cart.items.push({
          id: `item-${Date.now()}`,
          productId: product.id,
          name: product.name,
          price: product.price,
          quantity,
        });
      }

      cart.totalAmount = cart.items.reduce((sum, item) => sum + item.price * item.quantity, 0);
      this.carts.set(phone, cart);
      return cart;
    }
  }

  async createOrder(phone: string, customerName?: string, paymentStatus = 'PENDING') {
    const cart = await this.getCart(phone);
    if (!cart || cart.items.length === 0) return null;

    const orderNumber = `WS-${Math.floor(100000 + Math.random() * 900000)}`;

    try {
      const order = await db.order.create({
        data: {
          orderNumber,
          phone,
          customerName: customerName || 'WhatsApp Customer',
          items: JSON.stringify(cart.items),
          totalAmount: cart.totalAmount,
          paymentStatus,
          orderStatus: 'NEW',
        },
      });

      // Clear cart
      await db.cart.delete({ where: { id: cart.id } });
      return order;
    } catch {
      const order: LocalOrder = {
        id: `ord-${Date.now()}`,
        orderNumber,
        phone,
        customerName: customerName || 'WhatsApp Customer',
        items: JSON.stringify(cart.items),
        totalAmount: cart.totalAmount,
        paymentStatus,
        orderStatus: 'NEW',
        createdAt: new Date(),
      };

      this.orders.unshift(order);
      this.carts.delete(phone);
      return order;
    }
  }

  async getOrders() {
    try {
      const orders = await db.order.findMany({ orderBy: { createdAt: 'desc' } });
      if (orders && orders.length > 0) return orders;
      return this.orders;
    } catch {
      return this.orders;
    }
  }

  async updateOrderStatus(id: string, orderStatus: string, paymentStatus?: string) {
    try {
      return await db.order.update({
        where: { id },
        data: { orderStatus, ...(paymentStatus ? { paymentStatus } : {}) },
      });
    } catch {
      const ord = this.orders.find((o) => o.id === id);
      if (ord) {
        ord.orderStatus = orderStatus;
        if (paymentStatus) ord.paymentStatus = paymentStatus;
      }
      return ord || null;
    }
  }

  async getAllPreferences() {
    try {
      const prefs = await db.customerPreference.findMany({ orderBy: { lastInteraction: 'desc' } });
      if (prefs && prefs.length > 0) return prefs;
      return Array.from(this.preferences.values());
    } catch {
      return Array.from(this.preferences.values());
    }
  }
}

export const mockDb = new MockDatabaseStore();
