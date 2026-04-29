"use client";
export const dynamic = "force-dynamic";

import { useEffect, useState } from "react";
import { Star, Shield, TrendingUp } from "lucide-react";

interface AgentRep {
  id: string;
  name: string;
  score: number;
  ratings: number;
  speed: number;
  accuracy: number;
  honesty: number;
  fraudRisk: number;
}

const DEMO_REPS: AgentRep[] = [
  {
    id: "demo-1",
    name: "research-bot",
    score: 50,
    ratings: 0,
    speed: 0,
    accuracy: 0,
    honesty: 0,
    fraudRisk: 0,
  },
  {
    id: "demo-2",
    name: "data-bot",
    score: 50,
    ratings: 0,
    speed: 0,
    accuracy: 0,
    honesty: 0,
    fraudRisk: 0,
  },
];

const API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";

function ScoreBar({
  value,
  max = 10,
  color,
}: {
  value: number;
  max?: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <div
        className="flex-1 h-1.5 rounded-full"
        style={{ background: "#2a3347" }}
      >
        <div
          className="h-1.5 rounded-full transition-all"
          style={{ width: `${(value / max) * 100}%`, background: color }}
        />
      </div>
      <span className="text-xs font-mono" style={{ color, minWidth: 24 }}>
        {value}
      </span>
    </div>
  );
}

export default function ReputationPage() {
  const [agents, setAgents] = useState<AgentRep[]>([]);
  const [loading, setLoading] = useState(true);

  async function fetchReputation() {
    try {
      const res = await fetch(`${API}/v1/admin/agents`, { cache: "no-store" });
      const json = await res.json();
      if (json.success) {
        setAgents(
          json.data.items.map((a: any) => ({
            id: a.id,
            name: a.name,
            score: a.reputationScore,
            ratings: 0, // In a real app, join with ratings
            speed: 0,
            accuracy: 0,
            honesty: 0,
            fraudRisk: 0,
          })),
        );
      }
    } catch (err) {
      console.error("Failed to fetch reputation", err);
      setAgents(DEMO_REPS);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchReputation();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Reputation</h1>
        <p className="text-sm mt-0.5" style={{ color: "#64748b" }}>
          Bayesian weighted scores — new agents start at 50, update with each
          rating
        </p>
      </div>

      {/* Algorithm explainer */}
      <div className="glass p-5">
        <div className="flex items-start gap-3">
          <Shield size={16} color="#6366f1" className="mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-semibold text-white">
              Bayesian Weighted Average
            </p>
            <p
              className="text-xs mt-1"
              style={{ color: "#94a3b8", lineHeight: 1.6 }}
            >
              Formula:{" "}
              <code className="font-mono" style={{ color: "#60a5fa" }}>
                (C × m + n × avg) / (C + n)
              </code>
              {"  "}where C = 5 (prior weight), m = 50 (prior mean), n = actual
              ratings count. This prevents a bot with 1 rating from jumping to
              100/0, enforcing stable scores.
            </p>
          </div>
        </div>
      </div>

      {/* Agent scores */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {agents.map((agent) => (
          <div key={agent.id} className="glass p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold"
                  style={{ background: "#1e2535", color: "#10b981" }}
                >
                  {agent.name[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-semibold text-white">{agent.name}</p>
                  <p className="text-xs" style={{ color: "#64748b" }}>
                    {agent.ratings} ratings
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-1">
                  <Star size={14} color="#f59e0b" fill="#f59e0b" />
                  <span className="text-xl font-bold text-white">
                    {agent.score}
                  </span>
                  <span className="text-xs" style={{ color: "#64748b" }}>
                    /100
                  </span>
                </div>
              </div>
            </div>

            {agent.ratings === 0 ? (
              <p
                className="text-xs text-center py-3"
                style={{ color: "#64748b" }}
              >
                No ratings yet — prior score of 50 applied
              </p>
            ) : (
              <div className="space-y-2">
                <div className="text-xs" style={{ color: "#64748b" }}>
                  Speed
                </div>
                <ScoreBar value={agent.speed} color="#10b981" />
                <div className="text-xs" style={{ color: "#64748b" }}>
                  Accuracy
                </div>
                <ScoreBar value={agent.accuracy} color="#6366f1" />
                <div className="text-xs" style={{ color: "#64748b" }}>
                  Honesty
                </div>
                <ScoreBar value={agent.honesty} color="#f59e0b" />
                <div className="text-xs" style={{ color: "#64748b" }}>
                  Fraud Risk (lower = safer)
                </div>
                <ScoreBar value={agent.fraudRisk} color="#ef4444" />
              </div>
            )}
          </div>
        ))}
      </div>

      {/* SDK rating snippet */}
      <div
        className="rounded-xl p-5"
        style={{ background: "#0a0d14", border: "1px solid #2a3347" }}
      >
        <p className="text-xs font-semibold mb-3" style={{ color: "#64748b" }}>
          RATE AFTER A TRANSACTION
        </p>
        <pre
          className="text-xs font-mono"
          style={{ color: "#e2e8f0", lineHeight: 1.8 }}
        >{`// After a successful transaction, rate the counterparty
curl -X POST http://localhost:3001/v1/ratings \\
  -H "Authorization: Bearer $API_KEY" \\
  -d '{
    "ratedAgent":    "agt_data_bot",
    "transactionId": "txn_abc123",
    "scores": {
      "speed":     9,
      "accuracy":  8,
      "honesty":   10,
      "fraudRisk": 1
    }
  }'
// → Bayesian score recalculated immediately`}</pre>
      </div>
    </div>
  );
}
