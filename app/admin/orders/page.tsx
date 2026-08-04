'use client';

import { useState, useEffect } from 'react';
import { ShoppingBag, CheckCircle2, Clock, Phone, RefreshCw, MapPin } from 'lucide-react';

const ORDER_STATUSES = ['NEW', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED', 'CANCELLED'] as const;

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      setOrders(data.orders || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const updateOrder = async (id: string, patch: Record<string, string>) => {
    await fetch(`/api/orders/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    fetchOrders();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-emerald-400" />
            Orders & Shipments
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Track payments (UPI/COD) and shipment progress. Address collected on WhatsApp checkout.
          </p>
        </div>
        <button
          onClick={fetchOrders}
          className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs flex items-center gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <div className="space-y-4">
        {orders.length === 0 ? (
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-12 text-center text-slate-500 text-sm">
            No orders yet. Test checkout in the WA Simulator.
          </div>
        ) : (
          orders.map((order) => {
            let itemsList: any[] = [];
            try {
              itemsList = JSON.parse(order.items || '[]');
            } catch {
              itemsList = [];
            }

            return (
              <div
                key={order.id}
                className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-mono font-bold text-white text-lg">{order.orderNumber}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleString('en-IN')}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 ${
                        order.paymentStatus === 'PAID' || order.paymentStatus === 'COD'
                          ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                      }`}
                    >
                      {order.paymentStatus === 'PAID' ? (
                        <CheckCircle2 className="w-3 h-3" />
                      ) : (
                        <Clock className="w-3 h-3" />
                      )}
                      {order.paymentStatus}
                      {order.paymentMethod ? ` · ${order.paymentMethod}` : ''}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold border border-slate-700 text-slate-300">
                      {order.orderStatus}
                    </span>
                  </div>
                </div>

                <div className="grid md:grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-500 mb-1">Customer</div>
                    <div className="flex items-center gap-1 text-white font-medium">
                      <Phone className="w-3.5 h-3.5 text-emerald-400" />
                      {order.phone}
                    </div>
                    <div className="text-slate-300 mt-0.5">{order.customerName}</div>
                  </div>
                  <div className="md:col-span-2">
                    <div className="text-slate-500 mb-1 flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Address
                    </div>
                    <div className="text-slate-200 whitespace-pre-wrap">
                      {order.shippingAddress || '—'}
                    </div>
                  </div>
                </div>

                <div className="text-xs">
                  <div className="text-slate-500 mb-1">Items</div>
                  <div className="space-y-1">
                    {itemsList.map((item, idx) => (
                      <div key={idx} className="text-slate-300">
                        • <strong className="text-white">{item.name}</strong>
                        {item.code ? (
                          <span className="font-mono text-emerald-400/80"> ({item.code})</span>
                        ) : null}{' '}
                        x{item.quantity} — ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </div>
                    ))}
                  </div>
                  <div className="mt-2 font-bold text-emerald-400">
                    Total: ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800">
                  {order.paymentStatus !== 'PAID' && (
                    <button
                      onClick={() => updateOrder(order.id, { paymentStatus: 'PAID' })}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold"
                    >
                      Mark Paid
                    </button>
                  )}
                  {ORDER_STATUSES.filter((s) => s !== order.orderStatus).map((s) => (
                    <button
                      key={s}
                      onClick={() => updateOrder(order.id, { orderStatus: s })}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-[11px] font-semibold hover:border-slate-500"
                    >
                      → {s}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
