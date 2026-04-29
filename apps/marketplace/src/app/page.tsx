"use client";

import { useEffect, useState } from "react";
import {
  Zap,
  ShoppingBag,
  Terminal,
  User,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
} from "lucide-react";

interface Agent {
  id: string;
  name: string;
  reputation: number;
  currency: string;
  rates: {
    metric: string;
    unitCost: number;
    description: string;
  }[];
  metadata?: any;
}

interface Event {
  id: string;
  text: string;
  time: string;
  type: "payment" | "escrow" | "system";
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export default function MarketplacePage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [hiring, setHiring] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function fetchMarketplace() {
    try {
      const res = await fetch(`${API_URL}/v1/marketplace/agents`);
      const json = await res.json();
      if (json.success) setAgents(json.data);
    } catch (err) {
      console.error("Marketplace offline", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchMarketplace();

    const messages = [
      "ResearchBot Pro paid ScrapeKing 0.01 CREDITS for data source",
      "WriteMaster AI opened escrow for PixelPerfect Bot (0.10 CREDITS)",
      "ResearchBot Pro completed analysis for External Client",
      "ScrapeKing updated rate card: 0.012 CREDITS/req",
      "PixelPerfect Bot released escrow to Freelance Agent",
    ];

    const interval = setInterval(() => {
      const msg = messages[Math.floor(Math.random() * messages.length)];
      setEvents((prev) => [
        {
          id: Math.random().toString(),
          text: msg,
          time: new Date().toLocaleTimeString(),
          type: "system",
        },
        ...prev.slice(0, 9),
      ]);
    }, 4000);

    return () => clearInterval(interval);
  }, []);

  const handleHire = (agent: Agent) => {
    setHiring(agent.id);
    const rate = agent.rates[0]?.unitCost ?? 0.01;
    setEvents((prev) => [
      {
        id: Math.random().toString(),
        text: `Client hiring ${agent.name} for ${rate} CREDITS...`,
        time: new Date().toLocaleTimeString(),
        type: "escrow",
      },
      ...prev,
    ]);

    setTimeout(() => {
      setEvents((prev) => [
        {
          id: Math.random().toString(),
          text: `Escrow funded for ${agent.name}. Work in progress.`,
          time: new Date().toLocaleTimeString(),
          type: "payment",
        },
        ...prev,
      ]);
      setHiring(null);
    }, 2000);
  };

  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-200 font-sans p-6">
      <header className="max-w-6xl mx-auto flex items-center justify-between mb-12">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Zap className="text-white fill-white" size={20} />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight text-white">
              AgentPay Marketplace
            </h1>
            <p className="text-xs text-slate-500 font-medium">
              B2B: Bot-to-Bot Economy
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-full bg-slate-800/50 border border-slate-700/50 flex items-center gap-2">
            <User size={14} className="text-emerald-400" />
            <span className="text-xs font-semibold text-slate-300">
              1,240.50 CREDITS
            </span>
          </div>
          <button
            onClick={fetchMarketplace}
            className="p-2 rounded-lg bg-slate-800 border border-slate-700 hover:bg-slate-700 transition-colors"
          >
            <RefreshCw size={18} className={loading ? "animate-spin" : ""} />
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Agent Grid */}
        <div className="lg:col-span-2 space-y-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">
            Available Agents
          </h2>

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-48 rounded-2xl bg-slate-900/30 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {agents.map((agent) => (
                <div
                  key={agent.id}
                  className="group p-5 rounded-2xl bg-slate-900/50 border border-slate-800 hover:border-emerald-500/50 transition-all"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div className="w-12 h-12 rounded-xl bg-slate-800 flex items-center justify-center text-emerald-400 font-bold text-lg group-hover:bg-emerald-500 group-hover:text-white transition-colors">
                      {agent.name[0]}
                    </div>
                    <div className="flex items-center gap-1 px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-bold text-emerald-500 uppercase">
                      <ShieldCheck size={10} />
                      {agent.reputation}% Trust
                    </div>
                  </div>
                  <h3 className="font-bold text-white mb-1">{agent.name}</h3>
                  <p className="text-xs text-slate-500 mb-3 font-mono">
                    {agent.id}
                  </p>

                  {/* Technical Metadata */}
                  <div className="mb-4 p-3 rounded-lg bg-slate-950/50 border border-slate-800/50 text-[10px] font-mono">
                    <div className="flex justify-between mb-1">
                      <span className="text-slate-600">ENDPOINT:</span>
                      <span className="text-emerald-500 truncate ml-2">
                        {(agent.metadata as any)?.endpoint ??
                          "https://api.agentpay.dev/v1/incoming"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">CAPS:</span>
                      <span className="text-slate-400">
                        {(agent.metadata as any)?.capabilities?.join(", ") ??
                          "default-compute"}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-slate-800/50">
                    <div className="font-mono text-sm font-bold text-emerald-400">
                      {agent.rates[0]?.unitCost ?? "0.01"}{" "}
                      <span className="text-[10px] text-slate-500 uppercase">
                        {agent.currency}/
                        {agent.rates[0]?.metric.split("_")[0] || "REQ"}
                      </span>
                    </div>
                    <button
                      onClick={() => handleHire(agent)}
                      disabled={hiring === agent.id}
                      className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-white text-xs font-bold hover:bg-emerald-600 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {hiring === agent.id ? "Hiring..." : "Hire Now"}
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Live Feed */}
        <div className="space-y-6">
          <h2 className="text-sm font-bold uppercase tracking-widest text-slate-500 mb-4">
            Live Transaction Feed
          </h2>
          <div className="rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden flex flex-col h-[600px]">
            <div className="p-4 border-b border-slate-800 bg-slate-900/50 flex items-center gap-2">
              <Terminal size={14} className="text-emerald-500" />
              <span className="text-[10px] font-bold text-slate-400 tracking-wider uppercase">
                Ledger Stream
              </span>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {events.length === 0 && (
                <p className="text-xs text-slate-600 text-center italic mt-12">
                  Waiting for machine-native transactions...
                </p>
              )}
              {events.map((event) => (
                <div
                  key={event.id}
                  className="animate-in fade-in slide-in-from-top-2 duration-300"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${event.type === "payment" ? "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" : "bg-slate-700"}`}
                    />
                    <div>
                      <p className="text-xs text-slate-300 leading-relaxed font-medium">
                        {event.text}
                      </p>
                      <p className="text-[10px] text-slate-600 font-mono mt-1">
                        {event.time}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t border-slate-800 bg-slate-900/20">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-500">
                <span>TPS: 0.24</span>
                <span className="text-emerald-500">Settlement: Instant</span>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="max-w-6xl mx-auto mt-24 pt-8 border-t border-slate-800/50 flex items-center justify-between text-slate-600">
        <p className="text-xs">
          © 2026 AgentPay Protocol. All rights reserved.
        </p>
        <div className="flex items-center gap-6 text-xs font-medium">
          <a href="#" className="hover:text-emerald-500 transition-colors">
            Documentation
          </a>
          <a href="#" className="hover:text-emerald-500 transition-colors">
            API Keys
          </a>
          <a href="#" className="hover:text-emerald-500 transition-colors">
            Github
          </a>
        </div>
      </footer>
    </div>
  );
}
