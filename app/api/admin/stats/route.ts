import { NextResponse } from 'next/server';
import { verifyAdminRequest } from '@/lib/auth';
import { db } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const auth = await verifyAdminRequest(request);
    if (!auth) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const [products, orders, customers, logs] = await Promise.all([
      db.product.count(),
      db.order.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }),
      db.customerPreference.count(),
      db.whatsAppLog.count(),
    ]);

    const revenue = orders
      .filter((o) => o.paymentStatus === 'PAID' || o.paymentStatus === 'COD')
      .reduce((s, o) => s + o.totalAmount, 0);

    // Last 7 days chart from real orders
    const days: { day: string; revenue: number; orders: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const dayOrders = orders.filter((o) => {
        const t = new Date(o.createdAt).getTime();
        return t >= d.getTime() && t < next.getTime();
      });
      days.push({
        day: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        revenue: dayOrders.reduce((s, o) => s + o.totalAmount, 0),
        orders: dayOrders.length,
      });
    }

    return NextResponse.json({
      success: true,
      stats: {
        totalRevenue: revenue,
        totalOrders: orders.length,
        totalCustomers: customers,
        totalProducts: products,
        totalMessages: logs,
      },
      chartData: days,
      recentOrders: orders.slice(0, 5),
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to load stats';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
