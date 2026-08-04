/**
 * Safe schema upgrade for existing Neon DB (no wipe).
 * Run: npx tsx prisma/migrate-inline.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function run(sql: string, label: string) {
  try {
    await prisma.$executeRawUnsafe(sql);
    console.log('OK:', label);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : String(e);
    console.warn('SKIP/WARN:', label, '→', msg.slice(0, 200));
  }
}

async function main() {
  console.log('Starting safe migration...');

  // AdminUser
  await run(`ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "username" TEXT;`, 'admin.username');
  await run(
    `ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT true;`,
    'admin.mustChangePassword'
  );

  // Ensure unique usernames by id suffix for duplicates
  await run(
    `
    WITH ranked AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt") AS rn
      FROM "AdminUser"
      WHERE "username" IS NULL OR "username" = '' OR "username" = 'admin'
    )
    UPDATE "AdminUser" a
    SET "username" = CASE WHEN r.rn = 1 THEN 'admin' ELSE 'admin' || r.rn::text END
    FROM ranked r
    WHERE a.id = r.id AND (a."username" IS NULL OR a."username" = '' OR a."username" = 'admin');
  `,
    'admin username backfill unique'
  );

  // Fix: first admin only as admin, others admin2+
  await run(
    `
    WITH ordered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt") AS rn FROM "AdminUser"
    )
    UPDATE "AdminUser" a
    SET "username" = CASE WHEN o.rn = 1 THEN 'admin' ELSE 'admin' || o.rn::text END
    FROM ordered o
    WHERE a.id = o.id;
  `,
    'admin username renumber'
  );

  await run(
    `CREATE UNIQUE INDEX IF NOT EXISTS "AdminUser_username_key" ON "AdminUser"("username");`,
    'admin username unique index'
  );

  // Product
  await run(`ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "code" TEXT;`, 'product.code');
  await run(`ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "sku" TEXT;`, 'product.sku');
  await run(`ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "imageKey" TEXT;`, 'product.imageKey');

  await run(
    `
    WITH numbered AS (
      SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt") AS rn
      FROM "Product"
      WHERE "code" IS NULL OR "code" = ''
    )
    UPDATE "Product" p
    SET "code" = 'P-' || LPAD(n.rn::text, 4, '0')
    FROM numbered n
    WHERE p.id = n.id;
  `,
    'product code backfill'
  );

  // handle leftover nulls with unique-ish values
  await run(
    `
    UPDATE "Product"
    SET "code" = 'P-X' || substring(replace(id, '-', ''), 1, 8)
    WHERE "code" IS NULL OR "code" = '';
  `,
    'product code leftover'
  );

  await run(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Product_code_key" ON "Product"("code");`,
    'product code unique'
  );
  await run(
    `CREATE UNIQUE INDEX IF NOT EXISTS "Product_sku_key" ON "Product"("sku") WHERE "sku" IS NOT NULL;`,
    'product sku unique'
  );

  // Order
  await run(
    `ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "shippingAddress" TEXT NOT NULL DEFAULT '';`,
    'order.shippingAddress'
  );
  await run(`ALTER TABLE "Order" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;`, 'order.paymentMethod');
  await run(
    `UPDATE "Order" SET "customerName" = 'Customer' WHERE "customerName" IS NULL;`,
    'order.customerName fill'
  );

  // ConversationSession
  await run(
    `
    CREATE TABLE IF NOT EXISTS "ConversationSession" (
      id TEXT PRIMARY KEY,
      phone TEXT NOT NULL UNIQUE,
      step TEXT NOT NULL DEFAULT 'IDLE',
      context TEXT,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `,
    'ConversationSession table'
  );

  // Make code NOT NULL if all rows have values
  await run(`ALTER TABLE "Product" ALTER COLUMN "code" SET NOT NULL;`, 'product.code NOT NULL');
  await run(
    `ALTER TABLE "AdminUser" ALTER COLUMN "username" SET NOT NULL;`,
    'admin.username NOT NULL'
  );
  await run(
    `ALTER TABLE "AdminUser" ALTER COLUMN "username" SET DEFAULT 'admin';`,
    'admin.username default'
  );

  console.log('Migration finished.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
