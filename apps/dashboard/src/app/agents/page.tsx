"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { Users, Shield, Clock, Star } from "lucide-react";

interface Agent {
  id: string;
  name: string;
  ownerId: string;
  reputationScore: number;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  wallet?: { id: string; balance: string };
}

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

// Demo agents seeded during testing
const DEMO_AGENTS: Agent[] = [
  {
    id: "cmoixtffv0001sl0c9p5iw0ll",
    name: "research-bot",
    ownerId: "demo-company",
    reputationScore: 50,
    status: "active",
    metadata: { type: "research" },
    createdAt: new Date().toISOString(),
    wallet: { id: "cmoixtffv0002sl0c36nts67j", balance: "9.47" },
  },
  {
    id: "cmoixtml90005sl0c5vrf1m3a",
    name: "data-bot",
    ownerId: "demo-company",
    reputationScore: 50,
    status: "active",
    metadata: { type: "data-provider" },
    createdAt: new Date().toISOString(),
    wallet: { id: "cmoixtml90006sl0cgxleqsku", balance: "0.53" },
  },
];

export default function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchAgents() {
    try {
      const res = await fetch(`${API}/v1/admin/agents`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setAgents(json.data.items);
    } catch (err) {
      console.error("Failed to fetch agents", err);
      setAgents(DEMO_AGENTS);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchAgents();
  }, []);

  function statusBadge(s: string) {
    if (s === "active") return "badge badge-green";
    if (s === "suspended") return "badge badge-yellow";
    return "badge badge-red";
  }

  function reputationColor(score: number) {
    if (score >= 80) return "#10b981";
    if (score >= 60) return "#f59e0b";
    return "#ef4444";
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Agents</h1>
          <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
            Registered agent identities and wallet balances
          </p>
        </div>
        <div
          className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
          style={{ background: "#1e2535", border: "1px solid #2a3347" }}
        >
          <Users size={14} color="#64748b" />
          <span className="text-sm" style={{ color: "#94a3b8" }}>
            {agents.length} registered
          </span>
        </div>
      </div>

      <div className="glass overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid #2a3347" }}>
              {[
                "Agent",
                "Owner",
                "Technical",
                "Balance",
                "Reputation",
                "Status",
                "Registered",
              ].map((h) => (
                <th
                  key={h}
                  className="text-left px-5 py-3 text-xs font-medium"
                  style={{ color: "#64748b" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {agents.map((agent, i) => (
              <tr
                key={agent.id}
                className="transition-colors"
                style={{
                  borderBottom:
                    i < agents.length - 1 ? "1px solid #2a3347" : "none",
                  background: "transparent",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "#161b27")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "transparent")
                }
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold"
                      style={{ background: "#1e2535", color: "#10b981" }}
                    >
                      {agent.name[0].toUpperCase()}
                    </div>
                    <div>
                      <p className="font-medium text-white">{agent.name}</p>
                      <p
                        className="text-xs font-mono"
                        style={{ color: "#64748b" }}
                      >
                        {agent.id.slice(0, 16)}…
                      </p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4" style={{ color: "#94a3b8" }}>
                  {agent.ownerId}
                </td>
                <td className="px-5 py-4">
                  <p
                    className="text-[10px] font-mono truncate w-40"
                    style={{ color: "#10b981" }}
                  >
                    {(agent.metadata as any)?.endpoint ?? "None"}
                  </p>
                  <p
                    className="text-[9px] font-mono mt-1"
                    style={{ color: "#475569" }}
                  >
                    {Object.keys(agent.metadata).length} meta fields
                  </p>
                </td>
                <td className="px-5 py-4">
                  <span
                    className="font-mono font-semibold"
                    style={{ color: "#10b981" }}
                  >
                    {agent.wallet?.balance ?? "—"}
                  </span>
                  <span className="text-xs ml-1" style={{ color: "#64748b" }}>
                    CREDITS
                  </span>
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <Star
                      size={12}
                      color={reputationColor(agent.reputationScore)}
                    />
                    <span
                      style={{ color: reputationColor(agent.reputationScore) }}
                    >
                      {Number(agent.reputationScore).toFixed(1)}
                    </span>
                  </div>
                </td>
                <td className="px-5 py-4">
                  <span className={statusBadge(agent.status)}>
                    {agent.status}
                  </span>
                </td>
                <td className="px-5 py-4 text-xs" style={{ color: "#64748b" }}>
                  {new Date(agent.createdAt).toLocaleDateString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* API hint */}
      <div
        className="rounded-xl p-4 text-xs font-mono"
        style={{
          background: "#0f1117",
          border: "1px solid #2a3347",
          color: "#64748b",
        }}
      >
        <span style={{ color: "#10b981" }}>POST</span> /v1/agents/register
        {"  "}→{"  "}
        <span style={{ color: "#60a5fa" }}>
          {'{ "name": "my-bot", "ownerId": "my-company" }'}
        </span>
      </div>
    </div>
  );
}
