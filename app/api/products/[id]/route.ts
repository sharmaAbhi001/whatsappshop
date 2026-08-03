import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const updated = await db.product.update({
      where: { id },
      data: {
        ...body,
        ...(body.price !== undefined ? { price: parseFloat(body.price) } : {}),
        ...(body.inventory !== undefined ? { inventory: parseInt(body.inventory, 10) } : {}),
      },
    });

    return NextResponse.json({ success: true, product: updated });
  } catch (err: any) {
    if (err.code === 'P2025') {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message || 'Failed to update product' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    await db.product.delete({
      where: { id },
    });
    return NextResponse.json({ success: true, message: 'Product deleted' });
  } catch (err: any) {
    if (err.code === 'P2025') {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ error: err.message || 'Failed to delete product' }, { status: 500 });
  }
}
