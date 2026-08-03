'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  DollarSign,
  ShoppingBag,
  Users,
  Package,
  ArrowUpRight,
  Sparkles,
  MessageSquare,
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

  const [recentOrders, setRecentOrders] = useState<any[]>([]);
  const [customerPrefs, setCustomerPrefs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const chartData = [
    { day: 'Mon', revenue: 120, orders: 3 },
    { day: 'Tue', revenue: 210, orders: 5 },
    { day: 'Wed', revenue: 180, orders: 4 },
    { day: 'Thu', revenue: 340, orders: 8 },
    { day: 'Fri', revenue: 490, orders: 11 },
    { day: 'Sat', revenue: 620, orders: 14 },
    { day: 'Sun', revenue: 580, orders: 12 },
  ];

  const fetchData = async () => {
    setLoading(true);
    try {
      const [prodRes, ordRes, custRes] = await Promise.all([
        fetch('/api/products'),
        fetch('/api/orders'),
        fetch('/api/customers'),
      ]);

      const prods = await prodRes.json();
      const ords = await ordRes.json();
      const custs = await custRes.json();

      const ordersList = ords.orders || [];
      const revenue = ordersList.reduce((sum: number, o: any) => sum + (o.totalAmount || 0), 0);

      setStats({
        totalRevenue: revenue,
        totalOrders: ordersList.length,
        totalCustomers: (custs.customers || []).length,
        totalProducts: (prods.products || []).length,
      });

      setRecentOrders(ordersList.slice(0, 5));
      setCustomerPrefs((custs.customers || []).slice(0, 5));
    } catch (err) {
      console.error('Failed to load dashboard data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-gradient-to-r from-emerald-950/60 to-slate-900 border border-emerald-500/20 p-6 rounded-2xl">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <span>WhatsApp Shop Dashboard</span>
            <Sparkles className="w-5 h-5 text-emerald-400" />
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Real-time synchronization between LangGraph WhatsApp Agent and Admin Store.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchData}
            className="p-2.5 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl transition"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/admin/simulator"
            className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs rounded-xl transition flex items-center gap-2 shadow-lg shadow-emerald-500/20"
          >
            <MessageSquare className="w-4 h-4" />
            <span>Open WA Simulator</span>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Sales</span>
            <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <DollarSign className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-white">${stats.totalRevenue.toFixed(2)}</span>
            <span className="text-xs text-emerald-400 ml-2 font-medium flex items-center inline-flex gap-0.5">
              <TrendingUp className="w-3.5 h-3.5" /> +18.4%
            </span>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Orders</span>
            <div className="w-9 h-9 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400 flex items-center justify-center">
              <ShoppingBag className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-white">{stats.totalOrders}</span>
            <span className="text-xs text-slate-400 ml-2">Processed via WhatsApp</span>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">WhatsApp Leads</span>
            <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-white">{stats.totalCustomers}</span>
            <span className="text-xs text-slate-400 ml-2">Preferences Captured</span>
          </div>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 p-5 rounded-2xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Inventory</span>
            <div className="w-9 h-9 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-2xl font-bold text-white">{stats.totalProducts}</span>
            <span className="text-xs text-slate-400 ml-2">In Catalog</span>
          </div>
        </div>
      </div>

      {/* Analytics Chart & Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sales Performance Chart */}
        <div className="lg:col-span-2 bg-slate-900/60 border border-slate-800 p-6 rounded-2xl">
          <h2 className="text-base font-semibold text-white mb-4">Weekly Sales Performance</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="day" stroke="#64748b" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px' }}
                />
                <Area type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} fill="url(#colorRev)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Live Customer AI Preferences Stream */}
        <div className="bg-slate-900/60 border border-slate-800 p-6 rounded-2xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-white">Live AI Preferences</h2>
              <Link href="/admin/customers" className="text-xs text-emerald-400 hover:underline">
                View All
              </Link>
            </div>

            <div className="space-y-3">
              {customerPrefs.length === 0 ? (
                <div className="text-xs text-slate-500 py-8 text-center">
                  No WhatsApp preferences captured yet. Test with the simulator!
                </div>
              ) : (
                customerPrefs.map((pref) => (
                  <div key={pref.id} className="p-3 bg-slate-950/60 border border-slate-800 rounded-xl text-xs">
                    <div className="flex items-center justify-between font-semibold text-slate-200">
                      <span>📱 {pref.phone}</span>
                      <span className="text-[10px] text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md">
                        {pref.preferredCategory || 'General'}
                      </span>
                    </div>
                    <p className="text-slate-400 mt-1 line-clamp-1">"{pref.notes || 'Interested in products'}"</p>
                  </div>
                ))
              )}
            </div>
          </div>

          <Link
            href="/admin/webhooks"
            className="mt-4 py-2.5 text-center text-xs font-semibold text-slate-300 hover:text-emerald-400 bg-slate-950 border border-slate-800 rounded-xl transition flex items-center justify-center gap-1"
          >
            <span>WhatsApp Webhook Settings</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
