import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/auth';

const ALLOWED_ORDER = new Set([
  'NEW',
  'CONFIRMED',
  'PACKED',
  'SHIPPED',
  'DELIVERED',
  'CANCELLED',
]);
const ALLOWED_PAYMENT = new Set(['PENDING', 'PAID', 'FAILED', 'COD']);

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized: Admin privileges required' }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json();
    const { orderStatus, paymentStatus, paymentMethod, paymentRef } = body;

    if (orderStatus && !ALLOWED_ORDER.has(orderStatus)) {
      return NextResponse.json({ error: 'Invalid order status' }, { status: 400 });
    }
    if (paymentStatus && !ALLOWED_PAYMENT.has(paymentStatus)) {
      return NextResponse.json({ error: 'Invalid payment status' }, { status: 400 });
    }

    const existing = await db.order.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }

    // Restore inventory when cancelling a previously non-cancelled order
    if (orderStatus === 'CANCELLED' && existing.orderStatus !== 'CANCELLED') {
      try {
        const items = JSON.parse(existing.items || '[]') as Array<{
          productId?: string;
          quantity?: number;
        }>;
        await db.$transaction(async (tx) => {
          for (const item of items) {
            if (!item.productId || !item.quantity) continue;
            await tx.product.update({
              where: { id: item.productId },
              data: {
                inventory: { increment: item.quantity },
                isAvailable: true,
              },
            });
          }
          await tx.order.update({
            where: { id },
            data: {
              orderStatus: 'CANCELLED',
              ...(paymentStatus ? { paymentStatus } : {}),
              ...(paymentMethod ? { paymentMethod } : {}),
              ...(paymentRef !== undefined ? { paymentRef } : {}),
            },
          });
        });
      } catch (e) {
        console.error('[ORDER CANCEL] Inventory restore issue:', e);
        await db.order.update({
          where: { id },
          data: {
            orderStatus: 'CANCELLED',
            ...(paymentStatus ? { paymentStatus } : {}),
          },
        });
      }

      const updated = await db.order.findUnique({ where: { id } });
      return NextResponse.json({ success: true, order: updated });
    }

    const updated = await db.order.update({
      where: { id },
      data: {
        ...(orderStatus ? { orderStatus } : {}),
        ...(paymentStatus ? { paymentStatus } : {}),
        ...(paymentMethod ? { paymentMethod } : {}),
        ...(paymentRef !== undefined ? { paymentRef } : {}),
      },
    });

    return NextResponse.json({ success: true, order: updated });
  } catch (err: unknown) {
    const e = err as { code?: string; message?: string };
    if (e.code === 'P2025') {
      return NextResponse.json({ error: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json({ error: e.message || 'Failed to update order' }, { status: 500 });
  }
}
