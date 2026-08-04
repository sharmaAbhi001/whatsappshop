import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/auth';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();

    // Never allow arbitrary overwrite of id
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id: _ignore, createdAt, updatedAt, ...rest } = body;

    const data: Record<string, unknown> = { ...rest };

    if (body.price !== undefined) data.price = parseFloat(body.price);
    if (body.inventory !== undefined) {
      data.inventory = parseInt(String(body.inventory), 10);
      if (data.inventory === 0 && body.isAvailable === undefined) {
        data.isAvailable = false;
      }
    }
    if (body.sku !== undefined) {
      data.sku = body.sku?.trim() ? String(body.sku).trim().toUpperCase() : null;
    }

    const updated = await db.product.update({
      where: { id },
      data,
    });

    return NextResponse.json({ success: true, product: updated });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'P2025') {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    if (e.code === 'P2002') {
      return NextResponse.json({ error: 'Product code or SKU already exists' }, { status: 409 });
    }
    return NextResponse.json({ error: e.message || 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const { id } = await params;
    await db.product.delete({ where: { id } });
    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'P2025') {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ error: e.message || 'Failed to delete product' }, { status: 500 });
  }
}
