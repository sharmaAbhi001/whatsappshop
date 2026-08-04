'use client';

import { useState, useEffect } from 'react';
import { Webhook, Copy, Check, ExternalLink, ShieldCheck, Terminal, Smartphone } from 'lucide-react';

export default function AdminWebhooksPage() {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedToken, setCopiedToken] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState('https://your-domain.com/api/whatsapp/webhook');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWebhookUrl(`${window.location.origin}/api/whatsapp/webhook`);
    }
  }, []);

  const verifyToken = process.env.NEXT_PUBLIC_WHATSAPP_VERIFY_TOKEN || 'Set WHATSAPP_VERIFY_TOKEN in .env';

  const copyToClipboard = (text: string, setFn: (val: boolean) => void) => {
    navigator.clipboard.writeText(text);
    setFn(true);
    setTimeout(() => setFn(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Webhook className="w-6 h-6 text-emerald-400" />
          <span>Meta WhatsApp Cloud API Webhooks</span>
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          Complete webhook endpoints and configuration guidelines to integrate your single-tenant WhatsApp Shop with Meta Cloud API.
        </p>
      </div>

      {/* Primary Webhook Endpoints Box */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-6 shadow-xl">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-emerald-400" />
          <span>Your Active Webhook Details</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Callback URL */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Webhook Callback URL (GET & POST)
            </label>
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
              <code className="text-xs font-mono text-emerald-400 flex-1 truncate">{webhookUrl}</code>
              <button
                onClick={() => copyToClipboard(webhookUrl, setCopiedUrl)}
                className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg transition"
                title="Copy Webhook URL"
              >
                {copiedUrl ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Paste this URL into Meta Developer Console under <strong>WhatsApp -&gt; Configuration -&gt; Webhook Callback URL</strong>.
            </p>
          </div>

          {/* Verify Token */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider">
              Verify Token (`hub.verify_token`)
            </label>
            <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded-xl p-3">
              <code className="text-xs font-mono text-emerald-400 flex-1 truncate">{verifyToken}</code>
              <button
                onClick={() => copyToClipboard(verifyToken, setCopiedToken)}
                className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg transition"
                title="Copy Verify Token"
              >
                {copiedToken ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
            <p className="text-[11px] text-slate-400">
              Matches your environment variable <code className="text-slate-300 font-mono">WHATSAPP_VERIFY_TOKEN</code> in <code className="text-slate-300 font-mono">.env</code>.
            </p>
          </div>
        </div>

        {/* Subscribed Fields */}
        <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-xl space-y-2">
          <span className="text-xs font-semibold text-slate-300 uppercase tracking-wider block">
            Subscribed Webhook Fields in Meta Developer Console:
          </span>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 font-mono rounded-lg">
              messages
            </span>
            <span className="px-2.5 py-1 bg-slate-800 border border-slate-700 text-slate-300 font-mono rounded-lg">
              message_deliveries
            </span>
            <span className="px-2.5 py-1 bg-slate-800 border border-slate-700 text-slate-300 font-mono rounded-lg">
              message_reads
            </span>
          </div>
        </div>
      </div>

      {/* Step-by-Step Meta Portal Setup Tutorial */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Smartphone className="w-5 h-5 text-emerald-400" />
          <span>Step-by-Step Meta Developer Portal Instructions</span>
        </h2>

        <div className="space-y-4 text-xs text-slate-300">
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">1. Create a Meta Developer App</div>
            <p className="text-slate-400">
              Go to <a href="https://developers.facebook.com" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline flex items-center inline-flex gap-1">developers.facebook.com <ExternalLink className="w-3 h-3" /></a> and create an app with the type <strong>Business</strong>. Add the <strong>WhatsApp</strong> product.
            </p>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">2. Configure Webhook Endpoint</div>
            <p className="text-slate-400">
              In your Meta App Dashboard, navigate to <strong>WhatsApp -&gt; Configuration</strong>. Click <strong>Edit</strong> on Webhooks. Paste your Callback URL and Verify Token from above, then click <strong>Verify and Save</strong>.
            </p>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">3. Update `.env` Credentials</div>
            <p className="text-slate-400">
              Copy your <strong>Phone Number ID</strong> and <strong>Temporary or Permanent Access Token</strong> from Meta API Setup, and add them to your local project's <code className="text-emerald-300 font-mono">.env</code> file:
            </p>
            <pre className="p-3 bg-slate-900 rounded-lg text-[11px] font-mono text-slate-200 overflow-x-auto">
{`WHATSAPP_PHONE_NUMBER_ID="1000123456789"
WHATSAPP_ACCESS_TOKEN="EAAG..."
WHATSAPP_VERIFY_TOKEN="your_verify_token"
WHATSAPP_APP_SECRET="your_meta_app_secret"
SHOP_UPI_ID="yourshop@upi"
SHOP_NAME="Your Fashion Shop"`}
            </pre>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">4. Subscribe your App to the WABA (critical)</div>
            <p className="text-slate-400">
              Callback URL verify ≠ receiving events. Meta must link your WhatsApp Business Account to your App.
              In Graph API Explorer (or curl), with a token that has <code className="text-slate-300 font-mono">whatsapp_business_management</code>:
            </p>
            <pre className="p-3 bg-slate-900 rounded-lg text-[11px] font-mono text-slate-200 overflow-x-auto whitespace-pre-wrap">
{`# Check (empty data = webhooks will NOT reach you)
GET https://graph.facebook.com/v21.0/{WABA_ID}/subscribed_apps

# Fix — subscribe this app to the WABA
POST https://graph.facebook.com/v21.0/{WABA_ID}/subscribed_apps`}
            </pre>
            <p className="text-slate-400">
              Your test WABA ID is shown under WhatsApp → API Setup as <strong>WhatsApp Business Account ID</strong>.
              After POST, GET again and confirm your App ID appears in <code className="text-slate-300 font-mono">data</code>.
            </p>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">5. Meta Callback URL must match this host</div>
            <p className="text-slate-400">
              Exact value: <code className="text-emerald-300 font-mono">{webhookUrl}</code>
              <br />
              Verify token: <code className="text-emerald-300 font-mono">{verifyToken}</code>
            </p>
          </div>

          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2">
            <div className="font-bold text-emerald-400 text-sm">6. Start Receiving Messages Live!</div>
            <p className="text-slate-400">
              Add your personal number as a test recipient, then send "HII" to the Meta test number.
              Check Vercel Function logs for <code className="text-slate-300 font-mono">[WEBHOOK] Incoming event</code>.
              Also ensure Vercel env has <code className="text-slate-300 font-mono">WHATSAPP_ACCESS_TOKEN</code> and{' '}
              <code className="text-slate-300 font-mono">WHATSAPP_PHONE_NUMBER_ID</code> so replies can send.
            </p>
          </div>
        </div>
      </div>

      {/* Curl Test Command Box */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-bold text-white flex items-center gap-2">
          <Terminal className="w-4 h-4 text-emerald-400" />
          <span>Test Webhook Challenge locally with cURL</span>
        </h2>
        <pre className="p-3.5 bg-slate-950 rounded-xl text-xs font-mono text-emerald-300 overflow-x-auto border border-slate-800">
          {`curl "${webhookUrl}?hub.mode=subscribe&hub.verify_token=${verifyToken}&hub.challenge=CHALLENGE_ACCEPTED"`}
        </pre>
      </div>
    </div>
  );
}
