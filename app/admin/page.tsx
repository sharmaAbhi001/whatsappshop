'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  ShoppingBag,
  Users,
  Package,
  Sparkles,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip } from 'recharts';

export default function AdminOverviewPage() {
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalCustomers: 0,
    totalProducts: 0,
  });
  const [chartData, setChartData] = useState<{ day: string; revenue: number; orders: number }[]>([]);
  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/stats');
      const data = await res.json();
      if (data.stats) setStats(data.stats);
      if (data.chartData) setChartData(data.chartData);
      if (data.recentOrders) setRecentOrders(data.recentOrders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/20 p-6 rounded-2xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            Dashboard
            <Sparkles className="w-5 h-5 text-emerald-400" />
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Live metrics from orders, customers, and catalogue.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchData}
            className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/admin/simulator"
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded-xl"
          >
            Open Simulator
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Revenue (paid/COD)',
            value: `₹${stats.totalRevenue.toLocaleString('en-IN')}`,
            icon: DollarSign,
          },
          { label: 'Orders', value: stats.totalOrders, icon: ShoppingBag },
          { label: 'Customers', value: stats.totalCustomers, icon: Users },
          { label: 'Products', value: stats.totalProducts, icon: Package },
        ].map((card) => (
          <div
            key={card.label}
            className="bg-slate-900/80 border border-slate-800 rounded-2xl p-4"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-slate-400">{card.label}</span>
              <card.icon className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-xl font-bold text-white">{card.value}</div>
          </div>
        ))}
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4 text-sm text-slate-300">
          <TrendingUp className="w-4 h-4 text-emerald-400" />
          Last 7 days revenue
        </div>
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#34d399" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#34d399" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="day" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip
                contentStyle={{
                  background: '#0f172a',
                  border: '1px solid #1e293b',
                  borderRadius: 12,
                  fontSize: 12,
                }}
              />
              <Area type="monotone" dataKey="revenue" stroke="#34d399" fill="url(#rev)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-white mb-3">Recent orders</h3>
        <div className="space-y-2">
          {recentOrders.length === 0 ? (
            <p className="text-xs text-slate-500">No orders yet</p>
          ) : (
            recentOrders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between text-xs border-b border-slate-800/60 py-2"
              >
                <span className="font-mono text-emerald-400">{o.orderNumber}</span>
                <span className="text-slate-400">{o.phone}</span>
                <span className="text-white font-semibold">
                  ₹{Number(o.totalAmount).toLocaleString('en-IN')}
                </span>
                <span className="text-slate-400">{o.orderStatus}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
