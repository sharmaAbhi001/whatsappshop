'use client';

import { useState, useEffect } from 'react';
import { Users, Phone, Calendar, Sparkles, Tag, MessageCircle } from 'lucide-react';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/customers');
      const data = await res.json();
      setCustomers(data.customers || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Users className="w-6 h-6 text-emerald-400" />
          <span>WhatsApp Customer Preferences CRM</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Automated customer preference profiling extracted by LangGraph AI Agent from WhatsApp conversations.
        </p>
      </div>

      {/* Customer Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {customers.length === 0 ? (
          <div className="col-span-full bg-slate-900/60 border border-slate-800 rounded-2xl p-12 text-center text-slate-500">
            No customer profiles captured yet. When customers message "HII" on WhatsApp, their preferences will automatically populate here!
          </div>
        ) : (
          customers.map((cust) => (
            <div
              key={cust.id}
              className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 hover:border-slate-700 transition"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-bold text-white text-sm">{cust.phone}</h3>
                    <span className="text-[11px] text-slate-400">{cust.name || 'WhatsApp Customer'}</span>
                  </div>
                </div>
                <span className="text-[10px] bg-slate-800 text-slate-300 font-semibold px-2.5 py-1 rounded-full border border-slate-700">
                  Active User
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400 flex items-center gap-1">
                    <Tag className="w-3.5 h-3.5 text-emerald-400" /> Preferred Category:
                  </span>
                  <span className="font-semibold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
                    {cust.preferredCategory || 'Not specified'}
                  </span>
                </div>

                {cust.notes && (
                  <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-slate-300">
                    <div className="text-[10px] uppercase font-semibold text-slate-500 mb-1 flex items-center gap-1">
                      <MessageCircle className="w-3 h-3 text-slate-400" /> Interaction Note:
                    </div>
                    <p className="italic">"{cust.notes}"</p>
                  </div>
                )}

                <div className="flex items-center justify-between text-slate-500 text-[11px] pt-2">
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" /> Last Chat:
                  </span>
                  <span>{new Date(cust.lastInteraction || Date.now()).toLocaleDateString()}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
