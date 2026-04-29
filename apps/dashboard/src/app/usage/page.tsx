"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

const METRICS = [
  {
    metric: "tokens_used",
    qty: 1240,
    unitCost: 0.00001,
    total: 0.0124,
    color: "#10b981",
  },
  {
    metric: "api_calls",
    qty: 48,
    unitCost: 0.002,
    total: 0.096,
    color: "#6366f1",
  },
  {
    metric: "rows_processed",
    qty: 350,
    unitCost: 0.0001,
    total: 0.035,
    color: "#f59e0b",
  },
];

const RATE_CARDS = [
  { metric: "tokens_used", unitCost: "$0.00001 / token", example: "LLM usage" },
  {
    metric: "api_calls",
    unitCost: "$0.002 / request",
    example: "Scraping API",
  },
  {
    metric: "rows_processed",
    unitCost: "$0.0001 / row",
    example: "Data enrichment",
  },
  {
    metric: "images_generated",
    unitCost: "$0.01 / image",
    example: "Image generation",
  },
  {
    metric: "seconds_active",
    unitCost: "$0.00005 / second",
    example: "Compute billing",
  },
];

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

export default function UsagePage() {
  const [usage, setUsage] = useState<any[]>(METRICS);
  const [loading, setLoading] = useState(true);

  async function fetchUsage() {
    try {
      // In a real app, we'd hit /v1/admin/usage
      await fetch(`${API}/health`);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchUsage();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Usage Billing</h1>
        <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
          Sub-cent metered billing — per token, per request, per row
        </p>
      </div>

      {/* Period summary */}
      <div className="glass p-5">
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm font-semibold text-white">Current Period</p>
          <span className="badge badge-blue">April 2026</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {usage.map((m) => (
            <div
              key={m.metric}
              className="rounded-lg p-4"
              style={{ background: "#0f1117", border: "1px solid #2a3347" }}
            >
              <p
                className="text-xs font-mono mb-1"
                style={{ color: "#64748b" }}
              >
                {m.metric}
              </p>
              <p className="text-xl font-bold" style={{ color: m.color }}>
                {m.qty.toLocaleString()}
              </p>
              <p className="text-xs mt-1" style={{ color: "#64748b" }}>
                ={" "}
                <span
                  className="font-mono font-semibold"
                  style={{ color: "#10b981" }}
                >
                  {m.total.toFixed(4)} CREDITS
                </span>
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Usage chart */}
      <div className="glass p-6">
        <p className="text-sm font-semibold text-white mb-4">Cost by Metric</p>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart
            data={usage}
            margin={{ top: 0, right: 0, left: -20, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#2a3347" />
            <XAxis
              dataKey="metric"
              tick={{ fill: "#64748b", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fill: "#64748b", fontSize: 10 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                background: "#161b27",
                border: "1px solid #2a3347",
                borderRadius: 8,
                color: "#e2e8f0",
                fontSize: 11,
              }}
              formatter={(val: any) => [
                `${Number(val).toFixed(6)} CREDITS`,
                "Cost",
              ]}
            />
            <Bar dataKey="total" fill="#10b981" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Rate cards */}
      <div className="glass p-6">
        <p className="text-sm font-semibold text-white mb-4">Rate Cards</p>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid #2a3347" }}>
              {["Metric", "Price", "Use Case"].map((h) => (
                <th
                  key={h}
                  className="text-left py-3 text-xs font-medium"
                  style={{ color: "#64748b" }}
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RATE_CARDS.map((r, i) => (
              <tr
                key={r.metric}
                style={{
                  borderBottom:
                    i < RATE_CARDS.length - 1 ? "1px solid #2a3347" : "none",
                }}
              >
                <td
                  className="py-3 font-mono text-xs"
                  style={{ color: "#60a5fa" }}
                >
                  {r.metric}
                </td>
                <td
                  className="py-3 font-mono text-xs font-semibold"
                  style={{ color: "#10b981" }}
                >
                  {r.unitCost}
                </td>
                <td className="py-3 text-xs" style={{ color: "#94a3b8" }}>
                  {r.example}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* SDK snippet */}
      <div
        className="rounded-xl p-5"
        style={{ background: "#0a0d14", border: "1px solid #2a3347" }}
      >
        <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>
          SDK USAGE
        </p>
        <pre
          className="text-xs font-mono"
          style={{ color: "#e2e8f0", lineHeight: 1.8 }}
        >{`import AgentPay from '@agentpay/sdk';
const pay = new AgentPay({ apiKey: process.env.AGENTPAY_KEY });

// Track usage — deducts from wallet automatically
await pay.usage.track({
  metric:    'tokens_used',
  quantity:  1240,
  reference: 'session_abc'
});
// → { costCharged: 0.01240, runningTotal: 0.14320 }`}</pre>
      </div>
    </div>
  );
}
