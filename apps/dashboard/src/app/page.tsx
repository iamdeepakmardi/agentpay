"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import {
  Users,
  Wallet,
  ArrowLeftRight,
  Lock,
  TrendingUp,
  RefreshCw,
  CheckCircle,
  Clock,
} from "lucide-react";
import VolumeChart from "@/components/VolumeChart";

interface Stats {
  totalAgents: number;
  activeAgents: number;
  totalTransactions: number;
  totalVolume: number;
  openEscrows: number;
  recentTransactions: {
    id: string;
    from: string;
    to: string;
    amount: number;
    currency: string;
    status: string;
    reference: string | null;
    createdAt: string;
  }[];
  txByDay: { day: string; volume: number; count: number }[];
}

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div
      className="glass p-5 animate-fade-in"
      style={{ animationDelay: "0ms" }}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-medium mb-1" style={{ color: "#64748b" }}>
            {label}
          </p>
          <p className="text-2xl font-bold text-white">{value}</p>
          {sub && (
            <p className="text-xs mt-1" style={{ color: "#64748b" }}>
              {sub}
            </p>
          )}
        </div>
        <div
          className="w-10 h-10 rounded-lg flex items-center justify-center"
          style={{ background: `${color}20` }}
        >
          <Icon size={18} color={color} />
        </div>
      </div>
    </div>
  );
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    completed: "badge badge-green",
    pending: "badge badge-yellow",
    failed: "badge badge-red",
    reversed: "badge badge-gray",
  };
  return map[status] ?? "badge badge-gray";
}

export default function OverviewPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState(new Date());

  async function fetchStats() {
    try {
      const res = await fetch(`${API_URL}/v1/stats`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setStats(json.data);
    } catch {
      // API not reachable — show demo data
      setStats({
        totalAgents: 2,
        activeAgents: 2,
        totalTransactions: 2,
        totalVolume: 0.53,
        openEscrows: 0,
        recentTransactions: [
          {
            id: "txn_001",
            from: "research-bot",
            to: "data-bot",
            amount: 0.5,
            currency: "CREDITS",
            status: "completed",
            reference: "Escrow release",
            createdAt: new Date().toISOString(),
          },
          {
            id: "txn_002",
            from: "research-bot",
            to: "data-bot",
            amount: 0.03,
            currency: "CREDITS",
            status: "completed",
            reference: "web-scrape-job-001",
            createdAt: new Date().toISOString(),
          },
        ],
        txByDay: [{ day: "Mon Apr 28", volume: 0.53, count: 2 }],
      });
    } finally {
      setLoading(false);
      setLastRefresh(new Date());
    }
  }

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 15_000); // refresh every 15s
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Overview</h1>
          <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
            Agent-to-agent payment infrastructure
          </p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchStats();
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all"
          style={{
            background: "#1e2535",
            color: "#94a3b8",
            border: "1px solid #2a3347",
          }}
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Agents"
          value={stats?.totalAgents ?? "—"}
          sub={`${stats?.activeAgents ?? 0} active`}
          icon={Users}
          color="#10b981"
        />
        <StatCard
          label="Total Volume"
          value={stats ? `${stats.totalVolume.toFixed(4)}` : "—"}
          sub="CREDITS settled"
          icon={TrendingUp}
          color="#6366f1"
        />
        <StatCard
          label="Transactions"
          value={stats?.totalTransactions ?? "—"}
          sub="completed"
          icon={ArrowLeftRight}
          color="#f59e0b"
        />
        <StatCard
          label="Open Escrows"
          value={stats?.openEscrows ?? "—"}
          sub="awaiting release"
          icon={Lock}
          color="#ef4444"
        />
      </div>

      {/* Volume chart */}
      <div className="glass p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white">
            Settlement Volume — Last 7 Days
          </h2>
          <span className="text-xs" style={{ color: "#64748b" }}>
            CREDITS
          </span>
        </div>
        {stats?.txByDay && stats.txByDay.length > 0 ? (
          <VolumeChart data={stats.txByDay} />
        ) : (
          <div
            className="h-48 flex items-center justify-center"
            style={{ color: "#64748b" }}
          >
            <p className="text-sm">No transaction data yet</p>
          </div>
        )}
      </div>

      {/* Recent Transactions */}
      <div className="glass p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm font-semibold text-white">
            Recent Transactions
          </h2>
          <span className="text-xs" style={{ color: "#64748b" }}>
            Updated {lastRefresh.toLocaleTimeString()}
          </span>
        </div>

        {loading && !stats ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-12 rounded-lg animate-pulse"
                style={{ background: "#1e2535" }}
              />
            ))}
          </div>
        ) : stats?.recentTransactions.length === 0 ? (
          <p className="text-sm text-center py-8" style={{ color: "#64748b" }}>
            No transactions yet. Register agents and make your first payment.
          </p>
        ) : (
          <div className="space-y-2">
            {stats?.recentTransactions.map((tx) => (
              <div
                key={tx.id}
                className="flex items-center justify-between px-4 py-3 rounded-lg"
                style={{ background: "#0f1117" }}
              >
                <div className="flex items-center gap-3">
                  <CheckCircle size={14} color="#10b981" />
                  <div>
                    <p className="text-sm font-medium text-white">
                      <span style={{ color: "#60a5fa" }}>{tx.from}</span>
                      <span style={{ color: "#64748b" }}> → </span>
                      <span style={{ color: "#34d399" }}>{tx.to}</span>
                    </p>
                    {tx.reference && (
                      <p
                        className="text-xs mt-0.5"
                        style={{
                          color: "#64748b",
                          fontFamily: "JetBrains Mono",
                        }}
                      >
                        {tx.reference}
                      </p>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className={statusBadge(tx.status)}>{tx.status}</span>
                  <span
                    className="text-sm font-mono font-semibold"
                    style={{ color: "#10b981" }}
                  >
                    +{tx.amount.toFixed(4)}
                  </span>
                  <span className="text-xs" style={{ color: "#64748b" }}>
                    {new Date(tx.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Quick-start hint */}
      <div
        className="rounded-xl p-5 border"
        style={{
          background: "rgba(16,185,129,0.05)",
          borderColor: "rgba(16,185,129,0.2)",
        }}
      >
        <div className="flex items-start gap-3">
          <Clock size={16} color="#10b981" className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold" style={{ color: "#10b981" }}>
              Demo mode active
            </p>
            <p className="text-xs mt-1" style={{ color: "#94a3b8" }}>
              Two demo agents (research-bot, data-bot) have been registered and
              a payment + escrow flow completed. Check <strong>Wallets</strong>{" "}
              and <strong>Transactions</strong> to see the ledger.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
