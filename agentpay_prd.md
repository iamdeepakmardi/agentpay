# AgentPay — Product Requirements Document (PRD)

> **Version:** 0.1 — April 2026  
> **Author:** Deepak Mardi  
> **Status:** Draft  
> **Audience:** Self / Hiring Managers / OSS Contributors

---

## 1. Executive Summary

**AgentPay** is an open-source, self-hostable programmable payment and billing infrastructure for autonomous AI agents. It provides the commercial primitives — wallets, metered billing, escrow, invoices, and signed settlement — that allow software agents to transact with each other without human approval, bank bottlenecks, or KYC friction.

Think of it as **Stripe for autonomous software agents**.

> **One-liner:** Open-source programmable payment rails for AI agents and autonomous software.

---

## 2. Problem Statement

### The Emerging Reality
AI agents are increasingly delegating tasks to other agents — SEO bots buying keyword data, trading bots purchasing sentiment feeds, support bots paying translation services. This is the agent-to-agent economy.

### The Broken Status Quo
Today, when Agent A wants to pay Agent B for a service:

| Problem | Impact |
|---|---|
| Humans must approve every payment | Kills automation loop |
| Stripe/Razorpay too heavy for $0.002 transactions | Not economically viable |
| Credit cards impossible for bots | No bot identity layer |
| No native trust model | No fraud protection |
| No automated recurring settlement | Billing must be manual |
| Zero sub-cent billing support | LLM token economics impossible |

### The Opportunity
Protocols like Google's A2A define *how* agents communicate. **AgentPay defines how agents do business.** Just as HTTP enabling e-commerce didn't prevent Stripe from being built, A2A enabling agent collaboration opens a new product surface: commercial infrastructure for machine-native commerce.

---

## 3. Vision & Goals

### Vision
Build the foundational billing and settlement layer for the autonomous software economy.

### Goals (v1)
- ✅ Enable frictionless credit-based transfers between agents
- ✅ Support sub-cent metered billing (per token, per request, per second)
- ✅ Provide a programmable escrow primitive for task-completion settlement
- ✅ Expose a clean, developer-first REST API
- ✅ Ship a web dashboard for visibility and analytics
- ✅ Be fully self-hostable with a single `docker compose up`

### Non-Goals (v1)
- ❌ Real money movement / RBI-regulated rails (sandbox credits only)
- ❌ Blockchain / on-chain settlement (planned for v0.4 as optional adapter)
- ❌ Consumer-facing payments (focus is B2B / developer)
- ❌ AI agent orchestration (out of scope — only the billing layer)

---

## 4. Target Users & Personas

### Primary: The API Builder
> *"I ship paid APIs and want per-request billing without building a billing system."*

- Sells OCR, translation, scraping, enrichment, or data APIs
- Needs: metered usage tracking, wallet checks, invoices, webhooks

### Secondary: The AI Agent Developer
> *"My agent needs to autonomously purchase tools from other agents."*

- Builds LangChain / AutoGen / A2A-based agents
- Needs: agent identity, spend budgets, programmatic payment initiation

### Tertiary: The Platform Operator
> *"I run a marketplace where agents buy and sell services."*

- Needs: multi-tenant wallets, commission/take-rate logic, transaction visibility, fraud controls

---

## 5. Core Features (Scope)

### 5.1 Agent Identity Layer
Every agent is a first-class principal with a machine identity.

**Fields per agent:**
```json
{
  "agent_id": "seo-bot-12",
  "wallet_id": "agt_xxx",
  "public_key": "ed25519_pubkey_...",
  "api_key_hash": "sha256_...",
  "reputation_score": 91,
  "owner_id": "company_xyz",
  "created_at": "2026-04-28T00:00:00Z",
  "status": "active"
}
```

**Capabilities:**
- Register agent via `POST /agents/register`
- Issue scoped API keys
- Rotate keys without downtime
- Attach metadata (tags, owner, environment)

---

### 5.2 Wallet & Credit Ledger
Every agent has a credit wallet. Real INR/USD translation is optional via adapters.

**Rules:**
- Balances are **append-only ledger entries**, never mutated in-place
- Every debit/credit produces a corresponding counter-entry (double-entry bookkeeping)
- All transactions are **idempotent** — replay the same request, get the same result

**Wallet operations:**
| Endpoint | Description |
|---|---|
| `POST /wallets/create` | Create wallet for agent |
| `GET /wallets/:id/balance` | Get current balance |
| `POST /wallets/topup` | Add credits (fiat adapter hook) |
| `GET /wallets/:id/transactions` | Ledger history |

---

### 5.3 Transfer & Payment API
Instant credit transfer between registered agents.

```
POST /pay
{
  "from_agent": "bot-a",
  "to_agent":   "bot-b",
  "amount":     0.05,
  "currency":   "CREDITS",
  "reference":  "job_abc123",
  "idempotency_key": "pay_xyz789"
}
```

**Guarantees:**
- Atomic: both sides update or neither does
- Idempotent: duplicate requests don't double-charge
- Auditable: full ledger trail per transaction

---

### 5.4 Quote + Invoice API
Sellers expose a machine-readable pricing surface. Buyers get structured invoices.

**Seller exposes:**
```
POST /quote
{ "task": "enrich 1000 rows CSV" }

→ {
    "quote_id":    "qte_abc",
    "price":       0.14,
    "currency":    "CREDITS",
    "line_items":  [{ "description": "row enrichment", "unit": 0.00014, "qty": 1000 }],
    "expires_in":  60
  }
```

**Buyer converts to invoice:**
```
POST /invoice/create
{ "quote_id": "qte_abc", "buyer_agent": "bot-a" }
```

**Invoice lifecycle:** `draft → issued → paid → void`

---

### 5.5 Escrow System
The most powerful primitive. Funds are locked until a condition is satisfied.

**Flow:**
```
1. Buyer agent pays into escrow → funds locked
2. Seller agent completes work → submits proof/callback
3. Platform auto-releases funds to seller
4. (Optional) Dispute window before auto-release
```

**States:**
```
created → funded → work_submitted → released | disputed | refunded
```

**Endpoints:**
| Endpoint | Description |
|---|---|
| `POST /escrow/create` | Create escrow |
| `POST /escrow/:id/fund` | Lock buyer funds |
| `POST /escrow/:id/submit` | Seller marks work done |
| `POST /escrow/:id/release` | Auto or manual release |
| `POST /escrow/:id/dispute` | Raise dispute |

---

### 5.6 Metered (Usage-Based) Billing
Track sub-cent usage events and aggregate into invoices automatically.

```typescript
// SDK usage
trackUsage({
  agent_id:  "research-bot",
  metric:    "tokens_used",
  quantity:  1240,
  unit_cost: 0.00001,  // per token
  reference: "job_xyz"
});
```

**Aggregation:** Usage events roll up hourly → daily → monthly invoices.

**Supported metrics:**
- `tokens_used` — per LLM token
- `api_calls` — per request
- `rows_processed` — per data row
- `seconds_active` — per second of compute
- `images_generated` — per image

**Rate cards:** Sellers configure price per unit. Buyers see real-time spend.

---

### 5.7 Webhook Event System
Reliable event delivery for all transaction state changes.

**Events:**
```
payment.completed
payment.failed
escrow.funded
escrow.released
escrow.disputed
wallet.low_balance
invoice.created
invoice.paid
usage.threshold_reached
```

**Reliability guarantees:**
- HMAC-signed payloads (consumers verify authenticity)
- Exponential backoff retries (up to 5 attempts)
- Dead-letter queue for failed deliveries
- Delivery log viewable in dashboard

---

### 5.8 Reputation Layer
Agents rate counterparties after each completed transaction.

```json
{
  "rated_agent": "data-bot-1",
  "transaction_id": "txn_abc",
  "scores": {
    "speed":    9,
    "accuracy": 8,
    "honesty":  10
  },
  "fraud_risk": 1
}
```

Reputation scores feed into:
- Escrow auto-release eligibility
- Rate limit thresholds
- Dashboard fraud alerts

---

### 5.9 Web Dashboard
Real-time visibility into the agent economy on your platform.

**Screens:**
| Screen | Key Metrics |
|---|---|
| Overview | Total volume, active agents, open escrows |
| Wallets | Per-agent balances, top spenders |
| Transactions | Filterable ledger, export to CSV |
| Usage Billing | Per-metric spend, rate card editor |
| Escrow | Open escrow list, dispute queue |
| Webhooks | Delivery log, retry controls |
| Agents | Registry, API key management, reputation |
| Fraud Alerts | Anomaly flags, freeze controls |

---

## 6. System Architecture

```
┌──────────────────────────────────────────────────────┐
│                    Clients / Agents                   │
│        (SDK-JS, SDK-Python, raw REST, CLI)           │
└───────────────────────┬──────────────────────────────┘
                        │ HTTPS + API Key (HMAC signed)
┌───────────────────────▼──────────────────────────────┐
│                  API Gateway (Fastify)                │
│     Rate Limiting · Auth Middleware · Request Logs   │
└──┬─────────┬──────────┬──────────┬───────────────────┘
   │         │          │          │
   ▼         ▼          ▼          ▼
Agents   Wallets    Billing    Escrow
Service  Service    Service    Service
   │         │          │          │
   └────┬────┘          │          │
        │               │          │
        ▼               ▼          ▼
   ┌─────────────────────────────────┐
   │          PostgreSQL             │
   │  (Ledger · Agents · Invoices)  │
   └─────────────────────────────────┘
        │               │
        ▼               ▼
     Redis            Redis Streams
   (Cache/Rate)     (Webhook Queue)
                        │
                        ▼
               ┌────────────────┐
               │ Webhook Worker │
               │ (BullMQ/Redis) │
               └────────────────┘
```

### Stack
| Layer | Technology | Rationale |
|---|---|---|
| API | Node.js + TypeScript + Fastify | Fast, typed, familiar |
| Dashboard | Next.js | Full-stack single language |
| Database | PostgreSQL | ACID transactions for ledger |
| Cache | Redis (Upstash free) | Rate limits, idempotency keys |
| Queue | BullMQ (Redis-backed) | Webhook retry engine |
| Auth | API Keys + HMAC signatures | Machine-native, no OAuth overhead |
| Deployment | Docker Compose | One-command self-host |
| CI/CD | GitHub Actions | Free, OSS-standard |
| Monitoring | Better Stack (free) + Sentry | Errors + uptime |

---

## 7. Database Schema

### `agents`
```sql
id              UUID PRIMARY KEY
owner_id        UUID NOT NULL
name            VARCHAR(255)
public_key      TEXT
api_key_hash    TEXT
reputation_score DECIMAL DEFAULT 50
status          ENUM('active','suspended','deleted')
metadata        JSONB
created_at      TIMESTAMPTZ DEFAULT NOW()
```

### `wallets`
```sql
id          UUID PRIMARY KEY
agent_id    UUID REFERENCES agents(id)
balance     DECIMAL(18,8) DEFAULT 0
currency    VARCHAR(10) DEFAULT 'CREDITS'
created_at  TIMESTAMPTZ
```

### `ledger_entries`
```sql
id              UUID PRIMARY KEY
wallet_id       UUID REFERENCES wallets(id)
transaction_id  UUID
entry_type      ENUM('debit','credit')
amount          DECIMAL(18,8)
balance_after   DECIMAL(18,8)
description     TEXT
created_at      TIMESTAMPTZ
```

### `transactions`
```sql
id               UUID PRIMARY KEY
from_wallet_id   UUID
to_wallet_id     UUID
amount           DECIMAL(18,8)
currency         VARCHAR(10)
status           ENUM('pending','completed','failed','reversed')
idempotency_key  TEXT UNIQUE
reference        TEXT
metadata         JSONB
created_at       TIMESTAMPTZ
```

### `escrows`
```sql
id              UUID PRIMARY KEY
buyer_agent_id  UUID
seller_agent_id UUID
amount          DECIMAL(18,8)
status          ENUM('created','funded','work_submitted','released','disputed','refunded')
release_at      TIMESTAMPTZ
dispute_reason  TEXT
transaction_id  UUID
created_at      TIMESTAMPTZ
```

### `usage_events`
```sql
id          UUID PRIMARY KEY
agent_id    UUID
metric      VARCHAR(100)
quantity    DECIMAL(18,4)
unit_cost   DECIMAL(18,8)
total_cost  DECIMAL(18,8)
reference   TEXT
created_at  TIMESTAMPTZ
```

### `invoices`
```sql
id          UUID PRIMARY KEY
agent_id    UUID
period_start DATE
period_end   DATE
line_items  JSONB
total       DECIMAL(18,8)
status      ENUM('draft','issued','paid','void')
paid_at     TIMESTAMPTZ
created_at  TIMESTAMPTZ
```

### `webhook_endpoints`
```sql
id          UUID PRIMARY KEY
agent_id    UUID
url         TEXT
secret      TEXT  -- HMAC signing secret
events      TEXT[]
created_at  TIMESTAMPTZ
```

### `ratings`
```sql
id              UUID PRIMARY KEY
rater_agent_id  UUID
rated_agent_id  UUID
transaction_id  UUID
speed_score     INT CHECK (speed_score BETWEEN 1 AND 10)
accuracy_score  INT CHECK (accuracy_score BETWEEN 1 AND 10)
honesty_score   INT CHECK (honesty_score BETWEEN 1 AND 10)
fraud_risk      INT CHECK (fraud_risk BETWEEN 0 AND 10)
created_at      TIMESTAMPTZ
```

---

## 8. API Contracts (Key Endpoints)

### Agent Registration
```
POST /v1/agents/register
Authorization: Bearer <platform_key>

{
  "name": "seo-bot-12",
  "owner_id": "company_xyz",
  "metadata": { "environment": "production" }
}

→ 201 {
    "agent_id": "agt_abc123",
    "api_key": "sk_live_...",   ← shown once
    "wallet_id": "wal_xyz"
  }
```

### Pay
```
POST /v1/pay
Authorization: Bearer <agent_api_key>
X-Idempotency-Key: <uuid>

{
  "to_agent": "agt_bot_b",
  "amount": 0.05,
  "reference": "job_abc"
}

→ 200 {
    "transaction_id": "txn_...",
    "status": "completed",
    "balance_after": 4.95
  }
```

### Report Usage
```
POST /v1/usage/report
Authorization: Bearer <agent_api_key>

{
  "metric": "tokens_used",
  "quantity": 1240,
  "reference": "session_789"
}

→ 202 { "event_id": "evt_...", "cost_charged": 0.01240 }
```

### Create Escrow
```
POST /v1/escrow/create
Authorization: Bearer <buyer_api_key>

{
  "seller_agent": "agt_data_bot",
  "amount": 2.40,
  "auto_release_after": 3600
}

→ 201 {
    "escrow_id": "esc_...",
    "status": "created",
    "funded": false
  }
```

---

## 9. SDK Interface (JavaScript)

```typescript
import AgentPay from '@agentpay/sdk';

const pay = new AgentPay({ apiKey: process.env.AGENTPAY_KEY });

// Pay another agent
await pay.pay({ to: 'agt_bot_b', amount: 0.05, reference: 'job_abc' });

// Track usage
await pay.usage.track({ metric: 'tokens_used', quantity: 1240 });

// Create and fund escrow
const escrow = await pay.escrow.create({ seller: 'agt_data_bot', amount: 2.40 });
await escrow.fund();

// Get balance
const { balance } = await pay.wallet.balance();
```

---

## 10. Non-Functional Requirements

| Requirement | Target |
|---|---|
| API latency (p99) | < 200ms for payment endpoints |
| Ledger consistency | Strict ACID — no phantom balance reads |
| Idempotency window | 24 hours per idempotency key |
| Webhook delivery SLA | At least-once, within 60 seconds |
| Webhook max retries | 5 attempts with exponential backoff |
| Rate limiting | 100 req/min per API key (configurable) |
| Audit log retention | 90 days minimum |
| Uptime target | 99.5% for hosted demo |

---

## 11. Security Model

- **Authentication:** API keys (SHA-256 hashed at rest, shown once at creation)
- **Request Signing:** Optional Ed25519 signed payloads for high-security agents
- **Webhook Verification:** HMAC-SHA256 signature on all outbound events
- **Idempotency:** Redis-backed key store prevents replay attacks
- **Rate Limiting:** Per-key sliding window in Redis
- **Audit Trail:** Immutable append-only ledger; no UPDATE on financial rows
- **Secrets:** All secrets stored hashed; plaintext never persisted

---

## 12. Monorepo Structure

```
agentpay/
├── apps/
│   ├── dashboard/          # Next.js web dashboard
│   └── docs/               # Nextra docs site
├── services/
│   ├── api/                # Fastify REST API (TypeScript)
│   └── webhook-worker/     # BullMQ webhook dispatcher
├── packages/
│   ├── sdk-js/             # JavaScript/TypeScript SDK
│   ├── sdk-python/         # Python SDK
│   └── types/              # Shared TypeScript types
├── infra/
│   └── docker-compose.yml  # One-command local setup
├── .github/
│   └── workflows/          # CI/CD
└── README.md
```

**Tooling:** Turborepo + pnpm workspaces

---

## 13. Deployment Architecture (Zero Cost)

| Component | Free Tier Service |
|---|---|
| Dashboard + Docs | Vercel (free) |
| API | Render free tier or Railway |
| PostgreSQL | Neon (free) or Supabase |
| Redis | Upstash (free) |
| Monitoring | Better Stack (free) + Sentry |
| CI/CD | GitHub Actions |

**Total infra cost for MVP: ₹0**

---

## 14. Killer Demo Script

> This is what gets people to star the repo and share it.

```
Terminal 1: Research Bot
  → Receives scraping task
  → Calls AgentPay: GET /balance → 5.00 CREDITS
  → Calls AgentPay: POST /escrow/create { seller: data-bot, amount: 0.03 }
  → Sends task request to Data Bot

Terminal 2: Data Bot
  → Receives task
  → Checks escrow is funded
  → Performs scrape (mocked)
  → Calls AgentPay: POST /escrow/:id/submit
  → Funds auto-released → balance +0.03 CREDITS

Dashboard:
  → Transaction appears in real time
  → Escrow status: RELEASED
  → Both agent balances updated
```

All autonomous. No human in the loop. **That demo gets attention.**

---

## 15. 30-Day Build Plan

### Week 1 — Core Infrastructure
| Day | Task |
|---|---|
| 1–2 | Monorepo setup: Turborepo + pnpm + TypeScript |
| 3 | PostgreSQL schema + Prisma migrations |
| 4 | Agent registration + API key auth middleware |
| 5 | Wallet creation + balance endpoint |
| 6–7 | Ledger-based transfer (atomic, idempotent) |

### Week 2 — Billing & Dashboard
| Day | Task |
|---|---|
| 8–9 | Usage event ingestion + aggregation |
| 10 | Invoice generation (period close) |
| 11 | Quote + invoice API |
| 12–13 | Next.js dashboard: balances, transactions, agents |
| 14 | Spend analytics (top agents, revenue by metric) |

### Week 3 — Escrow & Webhooks
| Day | Task |
|---|---|
| 15–16 | Escrow state machine (create → fund → submit → release) |
| 17 | Dispute + refund flow |
| 18–19 | Webhook endpoint registration + BullMQ worker |
| 20 | HMAC signing + delivery log |
| 21 | Retry engine + dead-letter queue |

### Week 4 — Polish & Launch
| Day | Task |
|---|---|
| 22 | JS SDK (npm publish) |
| 23 | Python SDK (pypi publish) |
| 24–25 | Nextra docs site |
| 26 | Docker Compose one-command setup |
| 27 | README + demo GIF |
| 28 | Product Hunt listing + HN post draft |
| 29 | GitHub repo public launch |
| 30 | Monitoring, alerts, first retrospective |

---

## 16. OSS Launch Strategy (100 Stars)

### Channels
1. **GitHub** — Clean README, demo GIF, one-line install, clear value prop
2. **Product Hunt** — Launch with demo video + maker story
3. **Hacker News** — "Show HN: AgentPay — open-source billing rails for AI agents"
4. **Reddit r/selfhosted + r/MachineLearning** — Self-hostable framing
5. **X/Twitter** — Thread: "AI agents are becoming customers. Here's the infrastructure they need."

### README Hero Line
> Open-source programmable payment rails for AI agents and autonomous software.

### One-line Install
```bash
docker compose up
```

### Tweet Hook
> If AI agents become customers, they need payment rails.
> Built the open-source version. 
> → github.com/deepakmardi/agentpay

---

## 17. Resume + Hiring Narrative

### Resume Bullet
> Built and deployed **AgentPay** — an open-source usage-based billing and settlement platform for autonomous AI agents. Implemented double-entry ledger, idempotent payment API, programmable escrow state machine, metered billing engine, HMAC-signed webhooks with retry queue, and real-time dashboard using TypeScript, PostgreSQL, Redis, and Next.js.

### Interview Talking Points
Be ready to discuss:
- **Idempotency:** How duplicate payment requests are safely rejected
- **Ledger integrity:** Why financial rows are append-only and never updated
- **Escrow state machine:** The transitions, guards, and timeout logic
- **Webhook reliability:** At-least-once delivery, exponential backoff, dead-letter
- **Scale path:** Event partitioning, async aggregation, read replicas
- **Security:** API key hashing, HMAC signing, rate limiting layers

### What This Project Signals to Employers
| Signal | Demonstrated By |
|---|---|
| Backend systems depth | Ledger, transactions, idempotency |
| Payments domain knowledge | Escrow, invoices, metered billing |
| Production engineering | Retries, observability, audit logs |
| API design maturity | Clean REST contracts, versioned routes |
| Ownership mentality | Full-stack end-to-end: infra → docs → SDK |
| OSS credibility | Public repo, stars, contributor activity |

---

## 18. Future Roadmap

| Version | Features |
|---|---|
| **v0.1** | Wallets, transfers, ledger, API keys |
| **v0.2** | Usage billing, invoices, webhooks, dashboard |
| **v0.3** | Escrow, disputes, reputation, rate limiting |
| **v0.4** | Multi-currency, USDC adapter (Solana/Base), fiat adapter (Razorpay) |
| **v0.5** | Spend controls, budget caps, approval flows |
| **v1.0** | A2A protocol compatibility layer, LangChain tool adapter, OpenAI plugin |

---

## 19. Open Questions

> [!NOTE]
> Decisions needed before implementation begins

1. **Credits model:** 1 CREDIT = 1 INR or 1 CREDIT = $0.01 USD? (affects UX copy and rate cards)
2. **Escrow auto-release timeout:** Default 1 hour? Configurable per escrow?
3. **SDK Python priority:** Build after JS SDK or in parallel?
4. **Reputation score algorithm:** Simple average vs. Bayesian weighted?
5. **Docs site:** Nextra (Next.js native) or Docusaurus (more community)?
6. **Demo marketplace:** Ship a live mock "AI Tools Marketplace" as a separate app for the demo?

---

*Built with intent to demonstrate ledger systems, payments infrastructure, secure API design, and distributed billing — skills valued at Stripe, Ramp, Mercury, OpenAI, Anthropic, and API-first startups.*
