'use client';

import { useState } from 'react';
import { Send, Phone, Bot, User, Sparkles, RefreshCw, ShoppingCart, Check } from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  timestamp: string;
}

export default function AdminSimulatorPage() {
  const [phone, setPhone] = useState('+1 (555) 019-2834');
  const [inputMessage, setInputMessage] = useState('HII');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'bot',
      text: '👋 *Welcome to our WhatsApp Shop!* Reply with *"HII"* to start shopping!',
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

      const botReply: ChatMessage = {
        id: (Date.now() + 1).toString(),
        sender: 'bot',
        text: data.reply || 'Thank you for your message!',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, botReply]);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleQuickAction = (actionText: string) => {
    sendMessage(actionText);
  };

  const clearChat = () => {
    setMessages([
      {
        id: '1',
        sender: 'bot',
        text: '👋 *Welcome to our WhatsApp Shop!* Reply with *"HII"* to start shopping!',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  // Helper to format WhatsApp markdown (*bold*, _italic_)
  const renderFormattedText = (text: string) => {
    const formatted = text
      .replace(/\*(.*?)\*/g, '<strong>$1</strong>')
      .replace(/_(.*?)_/g, '<em>$1</em>')
      .replace(/`(.*?)`/g, '<code class="bg-slate-900 px-1 py-0.5 rounded text-emerald-300 font-mono">$1</code>')
      .replace(/\n/g, '<br/>');

    return <div dangerouslySetInnerHTML={{ __html: formatted }} />;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2">
            <Bot className="w-6 h-6 text-emerald-400" />
            <span>Interactive WhatsApp Agent Simulator</span>
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Test the complete LangGraph flow (Preference collection &rarr; Product recommendation &rarr; Cart &rarr; Payment) live in your browser.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 px-3 py-1.5 rounded-xl text-xs">
            <Phone className="w-3.5 h-3.5 text-emerald-400" />
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="bg-transparent text-white focus:outline-none w-32 font-mono"
            />
          </div>
          <button
            onClick={clearChat}
            className="p-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs transition"
            title="Reset Chat"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Simulator Container */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main WhatsApp Chat Window */}
        <div className="lg:col-span-2 bg-slate-900/90 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col h-[560px]">
          {/* WhatsApp Header */}
          <div className="bg-emerald-950/80 border-b border-emerald-500/20 p-4 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-500 text-slate-950 flex items-center justify-center font-bold">
                WA
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">WhatsApp Shop AI Assistant</h3>
                <span className="text-[10px] text-emerald-400 font-medium">Online • LangGraph Powered</span>
              </div>
            </div>
            <span className="text-xs text-slate-400 bg-slate-900 px-2.5 py-1 rounded-full border border-slate-800">
              {phone}
            </span>
          </div>

          {/* Chat Messages */}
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
                  <span>LangGraph Agent generating response...</span>
                </div>
              </div>
            )}
          </div>

          {/* Quick Pre-set Buttons */}
          <div className="p-2.5 bg-slate-950 border-t border-slate-800/80 flex items-center gap-2 overflow-x-auto text-[11px]">
            <span className="text-slate-500 font-semibold px-2">Quick:</span>
            <button
              onClick={() => handleQuickAction('HII')}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg border border-slate-700 whitespace-nowrap transition"
            >
              1. Reply "HII"
            </button>
            <button
              onClick={() => handleQuickAction('Clothing')}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg border border-slate-700 whitespace-nowrap transition"
            >
              2. Select "Clothing"
            </button>
            <button
              onClick={() => handleQuickAction('Buy 1')}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg border border-slate-700 whitespace-nowrap transition"
            >
              3. Reply "Buy 1"
            </button>
            <button
              onClick={() => handleQuickAction('Checkout')}
              className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg border border-slate-700 whitespace-nowrap transition"
            >
              4. Reply "Checkout"
            </button>
          </div>

          {/* Chat Input Bar */}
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
              placeholder="Type message like 'HII', 'Clothing', 'Buy 1', or 'Checkout'..."
              className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={loading || !inputMessage.trim()}
              className="p-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 rounded-xl transition disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* How It Works Guide Panel */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-emerald-400" />
            <span>Agent Workflow Lifecycle</span>
          </h3>

          <div className="space-y-3 text-xs text-slate-300">
            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="font-semibold text-emerald-400">Step 1: Greeting & Preference</span>
              <p className="text-slate-400">Customer messages "HII". Bot presents available shop categories.</p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="font-semibold text-emerald-400">Step 2: AI Recommendations</span>
              <p className="text-slate-400">Bot fetches matching products + cross-sell item from database and records customer preference in CRM.</p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="font-semibold text-emerald-400">Step 3: Cart Creation</span>
              <p className="text-slate-400">Replying "Buy 1" calculates line total and updates cart state.</p>
            </div>

            <div className="p-3 bg-slate-950 border border-slate-800 rounded-xl space-y-1">
              <span className="font-semibold text-emerald-400">Step 4: Payment & Admin Sync</span>
              <p className="text-slate-400">Replying "Checkout" places the order in database and notifies Admin dashboard immediately.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
