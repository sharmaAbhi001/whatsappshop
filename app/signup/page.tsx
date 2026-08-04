'use client';

import Link from 'next/link';
import { ShoppingBag, Lock, ArrowLeft } from 'lucide-react';

export default function SignupPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="w-full max-w-md bg-slate-900/80 border border-slate-800 backdrop-blur-xl rounded-2xl p-8 shadow-2xl text-center">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-4 shadow-inner">
          <Lock className="w-7 h-7" />
        </div>

        <h1 className="text-xl font-bold text-white mb-2">Single-Tenant Instance</h1>
        <p className="text-sm text-slate-400 mb-6">
          Public registration is disabled. This platform operates as a dedicated single-tenant store instance. Please sign in with your administrative credentials.
        </p>

        <Link
          href="/login"
          className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold rounded-xl transition flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Return to Admin Login</span>
        </Link>
      </div>
    </div>
  );
}
