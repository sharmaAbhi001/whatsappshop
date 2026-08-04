import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('admin123', 10);
  const u = await prisma.adminUser.findFirst({ orderBy: { createdAt: 'asc' } });
  if (!u) {
    await prisma.adminUser.create({
      data: {
        username: 'admin',
        email: 'admin@shop.com',
        name: 'Store Owner',
        passwordHash: hash,
        mustChangePassword: true,
      },
    });
    console.log('Created admin');
  } else {
    await prisma.adminUser.update({
      where: { id: u.id },
      data: {
        username: 'admin',
        passwordHash: hash,
        mustChangePassword: true,
        email: u.email || 'admin@shop.com',
        name: u.name || 'Store Owner',
      },
    });
    console.log('Reset admin password to admin123 (mustChangePassword=true)');
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
