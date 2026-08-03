import Link from 'next/link';
import {
  ShoppingBag,
  MessageSquare,
  Bot,
  Zap,
  ShieldCheck,
  Database,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  Lock,
  Layers,
  BarChart3,
  ExternalLink,
} from 'lucide-react';

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-emerald-500 selection:text-slate-950 relative overflow-hidden">
      {/* Dynamic Background Blur Accents */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] bg-gradient-to-b from-emerald-500/15 via-teal-500/5 to-transparent rounded-full blur-3xl pointer-events-none" />
      <div className="absolute top-1/3 right-0 w-[450px] h-[450px] bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

      {/* Header Navigation */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-slate-950/80 border-b border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 p-0.5 shadow-lg shadow-emerald-500/20">
              <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center text-emerald-400">
                <ShoppingBag className="w-5 h-5" />
              </div>
            </div>
            <div>
              <span className="font-bold text-lg text-white tracking-tight">WhatsApp Shop</span>
              <span className="ml-2 text-[10px] font-semibold uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                AI Engine
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-8 text-sm text-slate-300 font-medium">
            <a href="#features" className="hover:text-emerald-400 transition">Features</a>
            <a href="#ai-agent" className="hover:text-emerald-400 transition">AI Agent</a>
            <a href="#architecture" className="hover:text-emerald-400 transition">Architecture</a>
            <a href="#webhook" className="hover:text-emerald-400 transition">Webhook Integration</a>
          </nav>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold text-slate-300 hover:text-white px-4 py-2 rounded-xl transition"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="text-sm font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 px-4 py-2 rounded-xl transition shadow-lg shadow-emerald-500/20 flex items-center gap-1.5"
            >
              <span>Get Started</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative z-10 pt-20 pb-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-900 border border-slate-800 text-xs text-emerald-400 font-medium mb-8 shadow-inner">
          <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
          <span>Next.js 16 • LangGraph AI • Meta Cloud Webhook</span>
        </div>

        <h1 className="text-4xl sm:text-6xl font-extrabold text-white tracking-tight leading-[1.15] max-w-4xl mx-auto">
          Turn Your WhatsApp into an{' '}
          <span className="bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400 bg-clip-text text-transparent">
            Autonomous AI Sales Machine
          </span>
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed font-normal">
          Provide instant 24/7 shopping assistance, product discovery, smart cart building, and automated checkout directly inside WhatsApp with real-time Prisma DB synchronization.
        </p>

        <div className="mt-10 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            href="/signup"
            className="w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold rounded-2xl transition-all duration-200 shadow-xl shadow-emerald-500/25 flex items-center justify-center gap-2 text-base"
          >
            <span>Launch Admin Dashboard</span>
            <ArrowRight className="w-5 h-5" />
          </Link>
          <a
            href="#webhook"
            className="w-full sm:w-auto px-8 py-4 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 font-semibold rounded-2xl transition flex items-center justify-center gap-2 text-base"
          >
            <Zap className="w-5 h-5 text-emerald-400" />
            <span>Configure Webhook</span>
          </a>
        </div>

        {/* Live Conversation Preview */}
        <div id="ai-agent" className="mt-16 max-w-4xl mx-auto bg-slate-900/90 border border-slate-800/90 rounded-3xl p-4 sm:p-6 shadow-2xl backdrop-blur-xl relative">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
            <div className="flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-rose-500/80" />
              <div className="w-3 h-3 rounded-full bg-amber-500/80" />
              <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
              <span className="text-xs font-mono text-slate-400 ml-2">WhatsApp Webhook Simulation</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-1 rounded-full">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Live AI Agent Connected</span>
            </div>
          </div>

          <div className="space-y-4 text-left font-sans">
            {/* Customer Message */}
            <div className="flex items-start justify-end gap-3">
              <div className="bg-emerald-950/70 border border-emerald-800/50 text-emerald-100 rounded-2xl rounded-tr-none px-4 py-3 max-w-md text-sm shadow">
                <p>Hey! Show me oversized hoodies under $60 and add one to my cart.</p>
                <span className="text-[10px] text-emerald-400/70 mt-1 block text-right">10:42 AM ✓✓</span>
              </div>
            </div>

            {/* AI Agent Response */}
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shrink-0">
                <Bot className="w-4 h-4" />
              </div>
              <div className="bg-slate-950 border border-slate-800 text-slate-200 rounded-2xl rounded-tl-none px-4 py-3 max-w-md text-sm space-y-3 shadow">
                <p>
                  Here is our top recommendation based on your preferences:
                </p>
                <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-slate-800 flex items-center justify-center text-emerald-400 text-xl font-bold">
                    🧥
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="font-semibold text-white text-xs truncate">Modern Oversized Hoodie</h4>
                    <p className="text-[11px] text-emerald-400 font-bold">$49.99 • In Stock (25 left)</p>
                  </div>
                </div>
                <p className="text-xs text-slate-300">
                  ✅ Added 1x <span className="font-semibold text-white">Modern Oversized Hoodie</span> to your active cart! Total: <span className="text-emerald-400 font-bold">$49.99</span>.
                </p>
                <span className="text-[10px] text-slate-500 block">10:42 AM</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative">
        <div className="text-center mb-16">
          <h2 className="text-3xl font-bold text-white tracking-tight">
            Built for Scale, Security & High Conversions
          </h2>
          <p className="mt-3 text-slate-400 max-w-xl mx-auto text-sm sm:text-base">
            Everything you need to automate e-commerce customer support, catalog management, and transactional messaging.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-2xl hover:border-emerald-500/40 transition group">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4 group-hover:scale-110 transition duration-300">
              <Bot className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">LangGraph AI Conversational Agent</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Powered by LangChain & OpenAI GPT-4. State-aware architecture remembers buyer preferences, budget constraints, and active cart items.
            </p>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-2xl hover:border-emerald-500/40 transition group">
            <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 text-teal-400 flex items-center justify-center mb-4 group-hover:scale-110 transition duration-300">
              <Database className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Prisma & Neon PostgreSQL DB</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Serverless cloud PostgreSQL database with strict schema migrations for Products, Orders, Carts, Preferences, and WhatsApp Audit Logs.
            </p>
          </div>

          <div className="p-6 bg-slate-900/60 border border-slate-800 rounded-2xl hover:border-emerald-500/40 transition group">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mb-4 group-hover:scale-110 transition duration-300">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Resend 2FA Email Verification</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Secure admin sign-in and registration protected with single-use 6-digit OTP codes delivered via Resend API and verified domains.
            </p>
          </div>
        </div>
      </section>

      {/* Architecture & Webhook Section */}
      <section id="webhook" className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto border-t border-slate-800/80">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold mb-4 border border-emerald-500/20">
              <Zap className="w-3.5 h-3.5" />
              <span>Meta Cloud API Integration</span>
            </div>
            <h2 className="text-3xl font-bold text-white tracking-tight mb-4">
              Instant Webhook Setup & Real-time Handshake Verification
            </h2>
            <p className="text-slate-400 text-sm leading-relaxed mb-6">
              Connect Meta Developer Portal to your endpoint in seconds. Handshake GET verification returns plain-text challenge strings instantly while incoming POST events execute asynchronously.
            </p>

            <ul className="space-y-3 text-sm text-slate-300">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Endpoint: <code className="text-emerald-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 font-mono text-xs">/api/whatsapp/webhook</code></span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Pre-configured verify token matching <code className="text-emerald-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 font-mono text-xs">WHATSAPP_VERIFY_TOKEN</code></span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Supports Cloudflare Tunnels (<code className="text-emerald-300 bg-slate-900 px-2 py-0.5 rounded border border-slate-800 font-mono text-xs">npm run tunnel</code>) & Vercel deployment</span>
              </li>
            </ul>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 font-mono text-xs text-slate-300 shadow-xl overflow-x-auto">
            <div className="text-slate-500 mb-3">// Environment Configuration (.env)</div>
            <div className="text-emerald-400">DATABASE_URL="postgresql://user:password@ep-sample-123456.neon.tech/neondb"</div>
            <div className="text-emerald-400">RESEND_API_KEY="re_sample_key_123456789"</div>
            <div className="text-emerald-400">RESEND_FROM_EMAIL="noreply@yourdomain.com"</div>
            <div className="text-emerald-400">WHATSAPP_VERIFY_TOKEN="your_verify_token"</div>
            <div className="text-emerald-400">WHATSAPP_PHONE_NUMBER_ID="your_phone_number_id"</div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-slate-800/80 bg-slate-950 py-8 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold text-slate-400">WhatsApp Shop Admin Platform</span>
            <span>© 2026</span>
          </div>

          <div className="flex items-center gap-6">
            <Link href="/login" className="hover:text-slate-300 transition">Admin Login</Link>
            <Link href="/signup" className="hover:text-slate-300 transition">Admin Signup</Link>
            <Link href="/admin/dashboard" className="hover:text-slate-300 transition">Dashboard</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
