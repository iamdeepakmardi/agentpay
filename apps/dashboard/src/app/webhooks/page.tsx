"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { CheckCircle, XCircle, AlertCircle } from "lucide-react";

const EVENTS = [
  "payment.completed",
  "payment.failed",
  "escrow.funded",
  "escrow.released",
  "escrow.disputed",
  "wallet.low_balance",
  "invoice.created",
  "invoice.paid",
  "usage.threshold_reached",
];

const DEMO_DELIVERIES = [
  {
    id: "dlv_001",
    event: "payment.completed",
    url: "https://my-bot.fly.dev/hooks/agentpay",
    status: "delivered",
    httpStatus: 200,
    attempts: 1,
    createdAt: new Date(Date.now() - 180_000).toISOString(),
  },
  {
    id: "dlv_002",
    event: "escrow.released",
    url: "https://my-bot.fly.dev/hooks/agentpay",
    status: "delivered",
    httpStatus: 200,
    attempts: 1,
    createdAt: new Date(Date.now() - 90_000).toISOString(),
  },
];

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

function statusIcon(s: string) {
  if (s === "delivered") return <CheckCircle size={13} color="#10b981" />;
  if (s === "pending") return <AlertCircle size={13} color="#f59e0b" />;
  return <XCircle size={13} color="#ef4444" />;
}

export default function WebhooksPage() {
  const [deliveries, setDeliveries] = useState<any[]>(DEMO_DELIVERIES);
  const [loading, setLoading] = useState(true);

  async function fetchDeliveries() {
    try {
      // In a real app, we'd hit /v1/admin/webhooks
      await fetch(`${API}/health`);
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDeliveries();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Webhooks</h1>
        <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
          HMAC-signed event delivery with exponential backoff retries
        </p>
      </div>

      {/* Events list */}
      <div className="glass p-5">
        <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>
          SUPPORTED EVENTS
        </p>
        <div className="flex flex-wrap gap-2">
          {EVENTS.map((e) => (
            <span key={e} className="badge badge-gray font-mono text-xs">
              {e}
            </span>
          ))}
        </div>
      </div>

      {/* Delivery log */}
      <div className="glass overflow-hidden">
        <div className="px-5 py-3 border-b" style={{ borderColor: "#2a3347" }}>
          <p className="text-sm font-semibold text-white">Delivery Log</p>
        </div>
        <table className="w-full text-sm">
          <thead>
            <tr style={{ borderBottom: "1px solid #2a3347" }}>
              {["Status", "Event", "URL", "HTTP", "Attempts", "Time"].map(
                (h) => (
                  <th
                    key={h}
                    className="text-left px-5 py-3 text-xs font-medium"
                    style={{ color: "#64748b" }}
                  >
                    {h}
                  </th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {deliveries.map((d, i) => (
              <tr
                key={d.id}
                style={{
                  borderBottom:
                    i < deliveries.length - 1 ? "1px solid #2a3347" : "none",
                }}
              >
                <td className="px-5 py-4">{statusIcon(d.status)}</td>
                <td
                  className="px-5 py-4 font-mono text-xs"
                  style={{ color: "#60a5fa" }}
                >
                  {d.event}
                </td>
                <td
                  className="px-5 py-4 font-mono text-xs"
                  style={{ color: "#94a3b8" }}
                >
                  {d.url.slice(0, 40)}…
                </td>
                <td className="px-5 py-4">
                  <span className="badge badge-green">{d.httpStatus}</span>
                </td>
                <td className="px-5 py-4 text-xs" style={{ color: "#94a3b8" }}>
                  {d.attempts}
                </td>
                <td className="px-5 py-4 text-xs" style={{ color: "#64748b" }}>
                  {new Date(d.createdAt).toLocaleTimeString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Verification snippet */}
      <div
        className="rounded-xl p-5"
        style={{ background: "#0a0d14", border: "1px solid #2a3347" }}
      >
        <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>
          VERIFY SIGNATURE IN YOUR HANDLER
        </p>
        <pre
          className="text-xs font-mono"
          style={{ color: "#e2e8f0", lineHeight: 1.8 }}
        >{`import crypto from 'crypto';

// Express / Fastify handler
app.post('/hooks/agentpay', (req, res) => {
  const sig  = req.headers['x-agentpay-signature']; // sha256=...
  const body = JSON.stringify(req.body);
  const expected = 'sha256=' + crypto
    .createHmac('sha256', process.env.AGENTPAY_WEBHOOK_SECRET)
    .update(body).digest('hex');

  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return res.status(401).send('Invalid signature');
  }
  // ✅ Verified — process event
  console.log(req.body.type, req.body.data);
  res.sendStatus(200);
});`}</pre>
      </div>
    </div>
  );
}
