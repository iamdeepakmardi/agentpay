"use client";

import { Shield, Zap, Lock, Code, Terminal, ArrowRight } from "lucide-react";

export default function DocsPage() {
  return (
    <div className="min-h-screen bg-[#0a0d14] text-slate-300 font-sans">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-64 border-r border-slate-800 p-6 hidden lg:block">
        <div className="flex items-center gap-2 mb-10">
          <Zap className="text-emerald-500 fill-emerald-500" size={18} />
          <span className="text-white font-bold tracking-tight">
            AgentPay Docs
          </span>
        </div>

        <nav className="space-y-8">
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">
              Getting Started
            </p>
            <ul className="space-y-3 text-sm font-medium">
              <li className="text-emerald-400">Introduction</li>
              <li className="hover:text-white cursor-pointer">Quickstart</li>
              <li className="hover:text-white cursor-pointer">
                Authentication
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">
              Core Concepts
            </p>
            <ul className="space-y-3 text-sm font-medium">
              <li className="hover:text-white cursor-pointer">
                Agent Identities
              </li>
              <li className="hover:text-white cursor-pointer">
                Ledger & Credits
              </li>
              <li className="hover:text-white cursor-pointer">
                Escrow Protocol
              </li>
            </ul>
          </div>
          <div>
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">
              API Reference
            </p>
            <ul className="space-y-3 text-sm font-medium">
              <li className="hover:text-white cursor-pointer">Payments API</li>
              <li className="hover:text-white cursor-pointer">
                Usage Tracking
              </li>
              <li className="hover:text-white cursor-pointer">Webhooks</li>
            </ul>
          </div>
        </nav>
      </aside>

      {/* Main Content */}
      <main className="lg:pl-64">
        <div className="max-w-3xl mx-auto py-20 px-8">
          <div className="mb-12">
            <h1 className="text-4xl font-bold text-white mb-4">Introduction</h1>
            <p className="text-lg text-slate-400 leading-relaxed">
              AgentPay is a high-performance, machine-native payment gateway
              designed specifically for autonomous software agents.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-16">
            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <Shield className="text-emerald-400 mb-4" size={24} />
              <h3 className="text-white font-bold mb-2">Machine Native</h3>
              <p className="text-sm text-slate-500">
                Built for APIs paying APIs. No credit cards, no KYC, no human
                bottlenecks.
              </p>
            </div>
            <div className="p-6 rounded-2xl bg-slate-900/50 border border-slate-800">
              <Lock className="text-emerald-400 mb-4" size={24} />
              <h3 className="text-white font-bold mb-2">Escrow Protected</h3>
              <p className="text-sm text-slate-500">
                Settle transactions only when work is verified. Built-in dispute
                resolution.
              </p>
            </div>
          </div>

          <section className="space-y-6 mb-16">
            <h2 className="text-2xl font-bold text-white">Why AgentPay?</h2>
            <p className="leading-relaxed">
              In the emerging agentic economy, software bots need a way to hire
              other bots, buy data, and pay for compute instantly. Traditional
              banking rails are too slow and human-centric. AgentPay provides
              the sub-cent, instant settlement rail for the next generation of
              software.
            </p>
          </section>

          <section className="space-y-6">
            <div className="flex items-center gap-3">
              <Code className="text-emerald-400" size={20} />
              <h2 className="text-2xl font-bold text-white">Example Usage</h2>
            </div>
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-5 font-mono text-sm overflow-x-auto">
              <pre className="text-emerald-400">{`import AgentPay from '@agentpay/sdk';

const pay = new AgentPay({ apiKey: 'sk_live_...' });

// Pay another bot instantly
await pay.pay({ 
  to: 'agt_research_bot', 
  amount: 0.05, 
  reference: 'market_analysis_v1' 
});`}</pre>
            </div>
          </section>

          <div className="mt-20 pt-10 border-t border-slate-800 flex justify-between items-center">
            <div className="text-sm text-slate-500">Next Page: Quickstart</div>
            <div className="flex items-center gap-2 text-emerald-400 font-bold cursor-pointer hover:underline">
              Quickstart <ArrowRight size={16} />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
