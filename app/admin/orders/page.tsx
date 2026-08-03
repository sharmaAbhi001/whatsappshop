'use client';

import { useState, useEffect } from 'react';
import { ShoppingBag, CheckCircle2, Clock, Phone, DollarSign, RefreshCw } from 'lucide-react';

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

  const updateOrderStatus = async (id: string, orderStatus: string, paymentStatus?: string) => {
    try {
      await fetch(`/api/orders/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderStatus, paymentStatus }),
      });
      fetchOrders();
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-emerald-400" />
            <span>WhatsApp Orders & Cart Monitor</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Orders placed automatically when customers request checkout via WhatsApp bot.
          </p>
        </div>

        <button
          onClick={fetchOrders}
          className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition flex items-center gap-2 text-xs"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Orders</span>
        </button>
      </div>

      {/* Orders Table */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-950/80 text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-800">
              <tr>
                <th className="px-6 py-4">Order ID & Date</th>
                <th className="px-6 py-4">Customer Phone</th>
                <th className="px-6 py-4">Items Ordered</th>
                <th className="px-6 py-4">Total Amount</th>
                <th className="px-6 py-4">Payment Status</th>
                <th className="px-6 py-4">Order Progress</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-slate-300">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-500">
                    No orders placed yet. Open the <strong className="text-emerald-400">WA Simulator</strong> to test placing an order!
                  </td>
                </tr>
              ) : (
                orders.map((order) => {
                  let itemsList: any[] = [];
                  try {
                    itemsList = JSON.parse(order.items || '[]');
                  } catch {
                    itemsList = [];
                  }

                  return (
                    <tr key={order.id} className="hover:bg-slate-800/30 transition">
                      <td className="px-6 py-4 font-mono">
                        <div className="font-bold text-white text-sm">{order.orderNumber}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {new Date(order.createdAt).toLocaleDateString()}
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-white font-medium">
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span>{order.phone}</span>
                        </div>
                        <span className="text-[10px] text-slate-400">{order.customerName || 'WhatsApp User'}</span>
                      </td>

                      <td className="px-6 py-4 max-w-xs">
                        <div className="space-y-1">
                          {itemsList.map((item, idx) => (
                            <div key={idx} className="text-slate-300">
                              • <strong className="text-white">{item.name}</strong> (x{item.quantity})
                            </div>
                          ))}
                        </div>
                      </td>

                      <td className="px-6 py-4 font-bold text-emerald-400 text-sm">
                        ${order.totalAmount.toFixed(2)}
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border ${
                            order.paymentStatus === 'PAID'
                              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                          }`}
                        >
                          {order.paymentStatus === 'PAID' ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          <span>{order.paymentStatus}</span>
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                            order.orderStatus === 'COMPLETED'
                              ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                              : order.orderStatus === 'PROCESSING'
                              ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                          }`}
                        >
                          {order.orderStatus}
                        </span>
                      </td>

                      <td className="px-6 py-4 text-right space-x-2">
                        {order.paymentStatus !== 'PAID' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, order.orderStatus, 'PAID')}
                            className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 text-[11px] rounded-lg transition"
                          >
                            Mark Paid
                          </button>
                        )}
                        {order.orderStatus !== 'COMPLETED' && (
                          <button
                            onClick={() => updateOrderStatus(order.id, 'COMPLETED')}
                            className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] rounded-lg transition"
                          >
                            Mark Shipped
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
