import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Hash password for admin user
  const passwordHash = await bcrypt.hash('admin123', 10);

  // 1. Seed Admin User
  const admin = await prisma.adminUser.upsert({
    where: { email: 'admin@shop.com' },
    update: {
      name: 'Admin User',
      passwordHash: passwordHash,
    },
    create: {
      email: 'admin@shop.com',
      name: 'Admin User',
      passwordHash: passwordHash,
    },
  });

  console.log('Seeded Admin User:', admin.email);

  // 2. Seed Dummy Products
  const productsData = [
    {
      name: 'Modern Oversized Hoodie',
      description: 'Ultra-soft heavyweight fleece hoodie with relaxed boxy fit.',
      price: 49.99,
      inventory: 25,
      category: 'Clothing',
      imageUrl: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80',
      tags: 'hoodie, streetwear, winter',
      isAvailable: true,
    },
    {
      name: 'Wireless Noise-Canceling Earbuds',
      description: 'Crystal clear sound with active noise cancellation and 24h battery life.',
      price: 89.99,
      inventory: 14,
      category: 'Electronics',
      imageUrl: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80',
      tags: 'audio, bluetooth, wireless',
      isAvailable: true,
    },
    {
      name: 'Minimalist Leather Watch',
      description: 'Genuine Italian leather strap with scratch-resistant sapphire glass.',
      price: 119.50,
      inventory: 8,
      category: 'Accessories',
      imageUrl: 'https://images.unsplash.com/photo-1524805444758-089113d48a6d?auto=format&fit=crop&w=600&q=80',
      tags: 'watch, leather, premium',
      isAvailable: true,
    },
    {
      name: 'Organic Matcha Green Tea Powder',
      description: '100% Ceremonial grade Japanese matcha powder for daily energy.',
      price: 24.99,
      inventory: 40,
      category: 'Beverages',
      imageUrl: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?auto=format&fit=crop&w=600&q=80',
      tags: 'tea, matcha, organic, health',
      isAvailable: true,
    },
    {
      name: 'Ergonomic Mechanical Keyboard',
      description: 'Tactile hot-swappable switches with customizable RGB backlighting.',
      price: 129.99,
      inventory: 10,
      category: 'Electronics',
      imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?auto=format&fit=crop&w=600&q=80',
      tags: 'keyboard, tech, mechanical',
      isAvailable: true,
    },
  ];

  for (const product of productsData) {
    const existing = await prisma.product.findFirst({
      where: { name: product.name },
    });

    if (!existing) {
      const created = await prisma.product.create({
        data: product,
      });
      console.log('Created product:', created.name);
    } else {
      console.log('Product already exists:', existing.name);
    }
  }

  console.log('Database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
