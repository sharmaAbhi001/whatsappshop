'use client';

import { useState } from 'react';
import { Send, Phone, Bot, Sparkles, RefreshCw, Check } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
}

export default function AdminSimulatorPage() {
  const [phone, setPhone] = useState('919876543210');
  const [inputMessage, setInputMessage] = useState('hi');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'bot',
      text: '👋 *Simulator ready.* Type *hi* to start. Use *Reset session* to clear cart + checkout state for this phone.',
      timestamp: '12:00 PM',
    },
  ]);
  const [loading, setLoading] = useState(false);

  const sendMessage = async (textToSend?: string) => {
    const msg = textToSend || inputMessage;
    if (!msg.trim()) return;

    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: msg,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textToSend) setInputMessage('');
    setLoading(true);

    try {
      const res = await fetch('/api/whatsapp/simulate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, message: msg }),
      });

      const data = await res.json();

      // Prefer multi-message payload so image captions render as blocks
      if (Array.isArray(data.messages) && data.messages.length > 0) {
        const botMsgs: ChatMessage[] = data.messages.map(
          (m: { type: string; body?: string; caption?: string; link?: string }, i: number) => ({
            id: `${Date.now()}-${i}`,
            sender: 'bot' as const,
            text:
              m.type === 'image'
                ? `[Image${m.link ? ': ' + m.link : ''}]\n${m.caption || ''}`
                : m.body || '',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          })
        );
        setMessages((prev) => [...prev, ...botMsgs]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: (Date.now() + 1).toString(),
            sender: 'bot',
            text: data.reply || data.error || 'No reply',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const resetSession = async () => {
    try {
      await fetch('/api/whatsapp/reset-session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, clearLogs: false }),
      });
      setMessages([
        {
          id: '1',
          sender: 'bot',
          text: `Session + cart reset for *${phone}*. Type *hi* to start again.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } catch (err) {
      console.error(err);
    }
  };

  const renderFormattedText = (text: string) => {
    const formatted = text
      .replace(/\*(.*?)\*/g, '<strong>$1</strong>')
      .replace(/_(.*?)_/g, '<em>$1</em>')
      .replace(
        /`(.*?)`/g,
        '<code class="bg-slate-900 px-1 py-0.5 rounded text-emerald-300 font-mono">$1</code>'
      )
      .replace(/\n/g, '<br/>');

    return <div dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-emerald-400" />
            WhatsApp Agent Simulator
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Hinglish shopping assistant: greeting → products (images) → cart → partial checkout → address
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="bg-transparent text-white focus:outline-none w-36 font-mono"
            />
          </div>
          <button
            onClick={resetSession}
            className="px-3 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs transition flex items-center gap-2"
            title="Reset server session + cart"
          >
            <RefreshCw className="w-4 h-4" />
            Reset session
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[560px]">
          <div className="bg-emerald-950/80 border-b border-emerald-500/20 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-bold">
                WA
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Fashion Shop Assistant</h3>
                <span className="text-[10px] text-emerald-400 font-medium">Online • Session FSM</span>
              </div>
            </div>
            <span className="text-xs text-slate-400 bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
              {phone}
            </span>
          </div>

          <div className="flex-1 p-4 overflow-y-auto space-y-3 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:16px_16px]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl p-3.5 text-xs shadow-md ${
                    msg.sender === 'user'
                      ? 'bg-emerald-600 text-white rounded-tr-none'
                      : 'bg-slate-800 text-slate-100 border border-slate-700/80 rounded-tl-none'
                  }`}
                >
                  <div className="leading-relaxed">{renderFormattedText(msg.text)}</div>
                  <div className="text-[9px] opacity-70 text-right mt-1.5 flex items-center justify-end gap-1">
                    <span>{msg.timestamp}</span>
                    {msg.sender === 'user' && <Check className="w-3 h-3 text-emerald-200" />}
                  </div>
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-slate-800 text-slate-400 rounded-2xl px-4 py-2.5 text-xs border border-slate-700/80 animate-pulse flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  Agent thinking...
                </div>
              </div>
            )}
          </div>

          <div className="p-2.5 bg-slate-950 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto text-[11px]">
            {[
              'hi',
              'catalog',
              '2000 ke under kurta',
              'stock P-0001',
              'add 1',
              'cart',
              'checkout',
              'more',
              'sab',
              'skip',
              'UPI',
              'YES',
            ].map((q) => (
              <button
                key={q}
                onClick={() => sendMessage(q)}
                className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg border border-slate-700 whitespace-nowrap"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="p-3 bg-slate-900 border-t border-slate-800 flex items-center gap-2"
          >
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder="Message..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              className="p-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            Test flow
          </h3>
          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-semibold text-emerald-400">1. Greeting</span>
              <p className="text-slate-400 mt-1">hi / namaste → 2 featured products + how to shop</p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-semibold text-emerald-400">2. Natural language</span>
              <p className="text-slate-400 mt-1">
                catalog · &quot;2000 ke under kurta&quot; · wedding / style queries
              </p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-semibold text-emerald-400">3. Product ID + cart</span>
              <p className="text-slate-400 mt-1">P-0001 / KURTA-001 · add 1 · stock P-0001</p>
            </div>
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl">
              <span className="font-semibold text-emerald-400">4. Checkout</span>
              <p className="text-slate-400 mt-1">
                Partial lines → qty → name → address → UPI/COD → YES
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
