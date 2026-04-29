"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { Lock, CheckCircle, Clock, AlertTriangle } from "lucide-react";

interface EscrowRecord {
  id: string;
  buyer: string;
  seller: string;
  amount: number;
  status: string;
  releaseAt: string;
  createdAt: string;
}

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

const DEMO_ESCROWS: EscrowRecord[] = [
  {
    id: "cmoixuobv000hsl0cw2e68fjr",
    buyer: "research-bot",
    seller: "data-bot",
    amount: 0.5,
    status: "released",
    releaseAt: new Date(Date.now() + 300_000).toISOString(),
    createdAt: new Date(Date.now() - 180_000).toISOString(),
  },
];

const STATE_FLOW = ["created", "funded", "work_submitted", "released"];

function statusBadge(s: string) {
  const map: Record<string, string> = {
    created: "badge badge-gray",
    funded: "badge badge-blue",
    work_submitted: "badge badge-yellow",
    released: "badge badge-green",
    disputed: "badge badge-red",
    refunded: "badge badge-gray",
  };
  return map[s] ?? "badge badge-gray";
}

export default function EscrowPage() {
  const [escrows, setEscrows] = useState<EscrowRecord[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchEscrows() {
    try {
      const res = await fetch(`${API}/v1/admin/escrows`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) setEscrows(json.data.items);
    } catch (err) {
      console.error("Failed to fetch escrows", err);
      setEscrows(DEMO_ESCROWS);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchEscrows();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Escrow</h1>
        <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
          Funds locked until work is complete — auto-released after timeout
        </p>
      </div>

      {/* State machine diagram */}
      <div className="glass p-5">
        <p className="text-xs font-semibold mb-4" style={{ color: "#64748b" }}>
          STATE MACHINE
        </p>
        <div className="flex items-center gap-2 flex-wrap">
          {STATE_FLOW.map((state, i) => (
            <div key={state} className="flex items-center gap-2">
              <div
                className="px-3 py-1.5 rounded-lg text-xs font-semibold"
                style={{
                  background:
                    state === "released" ? "rgba(16,185,129,0.15)" : "#1e2535",
                  color: state === "released" ? "#10b981" : "#94a3b8",
                  border: `1px solid ${state === "released" ? "rgba(16,185,129,0.3)" : "#2a3347"}`,
                }}
              >
                {state.replace("_", " ")}
              </div>
              {i < STATE_FLOW.length - 1 && (
                <span style={{ color: "#2a3347" }}>→</span>
              )}
            </div>
          ))}
          <div className="flex items-center gap-2">
            <span style={{ color: "#2a3347" }}>or</span>
            <div
              className="px-3 py-1.5 rounded-lg text-xs font-semibold"
              style={{
                background: "rgba(239,68,68,0.1)",
                color: "#ef4444",
                border: "1px solid rgba(239,68,68,0.2)",
              }}
            >
              disputed
            </div>
          </div>
        </div>
      </div>

      {/* Escrow table */}
      <div className="glass overflow-hidden">
        <div className="px-5 py-3 border-b" style={{ borderColor: "#2a3347" }}>
          <p className="text-sm font-semibold text-white">Escrow Records</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid #2a3347" }}>
              {[
                "Escrow ID",
                "Buyer → Seller",
                "Amount",
                "Status",
                "Auto-Release",
                "Created",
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
            {escrows.map((e) => (
              <tr key={e.id}>
                <td
                  className="px-5 py-4 font-mono text-xs"
                  style={{ color: "#64748b" }}
                >
                  {e.id.slice(0, 20)}…
                </td>
                <td className="px-5 py-4">
                  <span style={{ color: "#60a5fa" }}>{e.buyer}</span>
                  <span style={{ color: "#64748b" }}> → </span>
                  <span style={{ color: "#34d399" }}>{e.seller}</span>
                </td>
                <td
                  className="px-5 py-4 font-mono font-semibold"
                  style={{ color: "#10b981" }}
                >
                  {Number(e.amount).toFixed(4)} CREDITS
                </td>
                <td className="px-5 py-4">
                  <span className={statusBadge(e.status)}>{e.status}</span>
                </td>
                <td className="px-5 py-4 text-xs" style={{ color: "#64748b" }}>
                  {new Date(e.releaseAt).toLocaleTimeString()}
                </td>
                <td className="px-5 py-4 text-xs" style={{ color: "#64748b" }}>
                  {new Date(e.createdAt).toLocaleTimeString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* API reference */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {[
          {
            method: "POST",
            path: "/v1/escrow/create",
            desc: "Create escrow between two agents",
          },
          {
            method: "POST",
            path: "/v1/escrow/:id/fund",
            desc: "Lock buyer funds",
          },
          {
            method: "POST",
            path: "/v1/escrow/:id/submit",
            desc: "Seller marks work done",
          },
          {
            method: "POST",
            path: "/v1/escrow/:id/release",
            desc: "Release funds to seller",
          },
        ].map(({ method, path, desc }) => (
          <div
            key={path}
            className="rounded-lg p-4"
            style={{ background: "#0f1117", border: "1px solid #2a3347" }}
          >
            <div className="flex items-center gap-2 mb-1">
              <span className="badge badge-green text-xs">{method}</span>
              <code className="text-xs font-mono" style={{ color: "#60a5fa" }}>
                {path}
              </code>
            </div>
            <p className="text-xs" style={{ color: "#64748b" }}>
              {desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
