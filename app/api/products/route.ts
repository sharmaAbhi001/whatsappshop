import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/auth';
import { generateNextProductCode } from '@/lib/products';

export async function GET(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const products = await db.product.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return NextResponse.json({ success: true, products });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch products';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const body = await request.json();
    const { name, description, price, inventory, category, imageUrl, imageKey, tags, sku } = body;

    if (!name || price === undefined || !category) {
      return NextResponse.json({ error: 'Name, price, and category are required' }, { status: 400 });
    }

    const code = body.code?.trim() || (await generateNextProductCode());
    const cleanSku = sku?.trim() ? String(sku).trim().toUpperCase() : null;
    const inv = parseInt(inventory || '0', 10);

    const newProduct = await db.product.create({
      data: {
        code,
        sku: cleanSku,
        name,
        description: description || '',
        price: parseFloat(price),
        inventory: inv,
        category,
        imageUrl: imageUrl || '',
        imageKey: imageKey || null,
        tags: tags || '',
        isAvailable: inv > 0,
      },
    });

    return NextResponse.json({ success: true, product: newProduct }, { status: 201 });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'P2002') {
      return NextResponse.json({ error: 'Product code or SKU already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: e.message || 'Failed to create product' }, { status: 500 });
  }
}
