"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { Wallet as WalletIcon } from "lucide-react";

interface Wallet {
  id: string;
  agentId: string;
  agentName: string;
  agentStatus: string;
  balance: number;
  currency: string;
  updatedAt: string;
}

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const DEMO_WALLETS = [
  {
    agentName: "research-bot",
    walletId: "cmoixtffv0002sl0c36nts67j",
    balance: "9.4700",
    currency: "CREDITS",
    txCount: 2,
  },
  {
    agentName: "data-bot",
    walletId: "cmoixtml90006sl0cgxleqsku",
    balance: "0.5300",
    currency: "CREDITS",
    txCount: 2,
  },
];

export default function WalletsPage() {
  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchWallets() {
    try {
      const res = await fetch(`${API}/v1/admin/wallets`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setWallets(json.data);
    } catch (err) {
      console.error("Failed to fetch wallets", err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchWallets();
  }, []);

  const totalBalance = wallets.reduce((s, w) => s + Number(w.balance), 0);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Wallets</h1>
        <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
          Credit balances — every change backed by an immutable ledger entry
        </p>
      </div>

      {/* Total supply */}
      <div className="glass p-5 flex items-center gap-4">
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center"
          style={{ background: "rgba(16,185,129,0.15)" }}
        >
          <WalletIcon size={20} color="#10b981" />
        </div>
        <div>
          <p className="text-xs" style={{ color: "#64748b" }}>
            Total Credits In Circulation
          </p>
          <p className="text-3xl font-bold text-white">
            {totalBalance.toFixed(4)}
          </p>
          <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>
            CREDITS · 1 CREDIT = $0.01 USD
          </p>
        </div>
      </div>

      {/* Wallet cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {wallets.map((w) => {
          const pct =
            totalBalance > 0 ? (Number(w.balance) / totalBalance) * 100 : 0;
          return (
            <div key={w.id} className="glass p-5">
              <div className="flex items-center gap-3 mb-4">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center font-bold"
                  style={{ background: "#1e2535", color: "#10b981" }}
                >
                  {w.agentName[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-white">{w.agentName}</p>
                  <p className="text-xs font-mono" style={{ color: "#64748b" }}>
                    {w.id.slice(0, 20)}…
                  </p>
                </div>
              </div>
              <p className="text-3xl font-bold" style={{ color: "#10b981" }}>
                {Number(w.balance).toFixed(4)}
              </p>
              <p className="text-xs mt-0.5" style={{ color: "#64748b" }}>
                {w.currency}
              </p>
              <div className="mt-4">
                <div
                  className="flex justify-between text-xs mb-1"
                  style={{ color: "#64748b" }}
                >
                  <span>Share of total</span>
                  <span>{pct.toFixed(1)}%</span>
                </div>
                <div
                  className="h-1.5 rounded-full"
                  style={{ background: "#2a3347" }}
                >
                  <div
                    className="h-1.5 rounded-full"
                    style={{ width: `${pct}%`, background: "#10b981" }}
                  />
                </div>
              </div>
              <div className="mt-3 text-xs" style={{ color: "#64748b" }}>
                Updated {new Date(w.updatedAt).toLocaleTimeString()}
              </div>
            </div>
          );
        })}
      </div>

      {/* Ledger integrity */}
      <div className="glass p-5">
        <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>
          LEDGER DESIGN
        </p>
        <div
          className="space-y-2 text-xs font-mono"
          style={{ color: "#94a3b8", lineHeight: 1.8 }}
        >
          <p>
            <span style={{ color: "#ef4444" }}>DEBIT</span> research-bot -0.03 →
            balance: 9.97
          </p>
          <p>
            <span style={{ color: "#10b981" }}>CREDIT</span> data-bot +0.03 →
            balance: 0.03
          </p>
          <p style={{ color: "#2a3347" }}>
            ─────────────────────────────────────
          </p>
          <p>
            <span style={{ color: "#ef4444" }}>DEBIT</span> research-bot -0.50 →
            balance: 9.47 (escrow fund)
          </p>
          <p>
            <span style={{ color: "#10b981" }}>CREDIT</span> data-bot +0.50 →
            balance: 0.53 (escrow release)
          </p>
        </div>
      </div>
    </div>
  );
}
