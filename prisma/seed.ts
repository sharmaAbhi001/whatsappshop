// prisma/seed.ts
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  const passwordHash = await bcrypt.hash('admin123', 10);

  const existingAdmin = await prisma.adminUser.findFirst();
  if (!existingAdmin) {
    const admin = await prisma.adminUser.create({
      data: {
        username: 'admin',
        email: 'admin@shop.com',
        name: 'Store Owner',
        passwordHash,
        mustChangePassword: true,
      },
    });
    console.log('Seeded Admin User:', admin.username, '(must change password on first login)');
  } else {
    // Ensure mustChangePassword column is usable on older rows
    if (existingAdmin.mustChangePassword === undefined) {
      await prisma.adminUser.update({
        where: { id: existingAdmin.id },
        data: { mustChangePassword: true },
      });
    }
    console.log('Admin already exists, skipping credential seed');
  }

  const productsData = [
    {
      code: 'P-0001',
      sku: 'KURTA-001',
      name: 'Red Silk Kurta',
      description: 'Festive silk kurta with embroidery. Perfect for weddings.',
      price: 2499,
      inventory: 12,
      category: 'Kurtas',
      imageUrl:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
      tags: 'kurta, silk, festive, red',
      isAvailable: true,
    },
    {
      code: 'P-0002',
      sku: 'KURTA-002',
      name: 'Navy Cotton Kurta',
      description: 'Everyday cotton kurta, breathable and soft.',
      price: 1299,
      inventory: 20,
      category: 'Kurtas',
      imageUrl:
        'https://images.unsplash.com/photo-1594938298603-c8148c4dae35?auto=format&fit=crop&w=600&q=80',
      tags: 'kurta, cotton, casual',
      isAvailable: true,
    },
    {
      code: 'P-0003',
      sku: 'SARI-001',
      name: 'Emerald Banarasi Saree',
      description: 'Classic Banarasi weave saree with golden border.',
      price: 4999,
      inventory: 6,
      category: 'Sarees',
      imageUrl:
        'https://images.unsplash.com/photo-1610030469983-98e550d6193c?auto=format&fit=crop&w=600&q=80',
      tags: 'saree, banarasi, wedding',
      isAvailable: true,
    },
    {
      code: 'P-0004',
      sku: 'DUP-001',
      name: 'Chiffon Dupatta Set',
      description: 'Lightweight chiffon dupatta with lace border.',
      price: 699,
      inventory: 30,
      category: 'Accessories',
      imageUrl:
        'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?auto=format&fit=crop&w=600&q=80',
      tags: 'dupatta, accessories',
      isAvailable: true,
    },
    {
      code: 'P-0005',
      sku: 'LEH-001',
      name: 'Pink Bridal Lehenga',
      description: 'Heavy embroidered bridal lehenga with blouse and dupatta.',
      price: 18999,
      inventory: 3,
      category: 'Lehengas',
      imageUrl:
        'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?auto=format&fit=crop&w=600&q=80',
      tags: 'lehenga, bridal, wedding',
      isAvailable: true,
    },
  ];

  for (const product of productsData) {
    const existing = await prisma.product.findFirst({
      where: {
        OR: [{ code: product.code }, { sku: product.sku }, { name: product.name }],
      },
    });

    if (!existing) {
      const created = await prisma.product.create({ data: product });
      console.log('Created product:', created.code, created.name);
    } else {
      // Ensure legacy rows get P-NNNN codes when still cuid placeholders
      if (!existing.code || !/^P-\d+$/i.test(existing.code)) {
        try {
          await prisma.product.update({
            where: { id: existing.id },
            data: {
              code: product.code,
              sku: existing.sku || product.sku,
            },
          });
          console.log('Updated code for:', existing.name, '→', product.code);
        } catch {
          console.log('Product exists:', existing.name);
        }
      } else {
        console.log('Product already exists:', existing.code, existing.name);
      }
    }
  }

  // Normalize remaining products without P- codes
  const all = await prisma.product.findMany({ orderBy: { createdAt: 'asc' } });
  let seq = 1;
  for (const p of all) {
    if (!p.code || !/^P-\d+$/i.test(p.code)) {
      const code = `P-${String(seq).padStart(4, '0')}`;
      try {
        await prisma.product.update({ where: { id: p.id }, data: { code } });
        console.log('Assigned code', code, 'to', p.name);
      } catch {
        /* collision */
      }
    }
    const m = p.code?.match(/^P-(\d+)$/i);
    if (m) seq = Math.max(seq, parseInt(m[1], 10) + 1);
    else seq++;
  }

  console.log('Database seeding completed successfully!');
  console.log('Default login: admin / admin123 (forced password change on first login)');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
