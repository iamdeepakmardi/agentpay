<div align="center">

# AgentPay

**Open-source programmable payment rails for AI agents and autonomous software.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-blue)](https://www.typescriptlang.org/)
[![pnpm](https://img.shields.io/badge/pnpm-10-orange)](https://pnpm.io/)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](CONTRIBUTING.md)

[Docs](https://agentpay.dev/docs) · [API Reference](https://agentpay.dev/docs/api) · [Demo](https://demo.agentpay.dev) · [Discord](https://discord.gg/agentpay)

</div>

---

## What is AgentPay?

AI agents are increasingly delegating tasks to other agents — research bots buying data, trading bots purchasing feeds, support bots paying translation services. **AgentPay is the commercial infrastructure layer that makes this possible.**

Think: **Stripe + AWS metering, but for machine-to-machine commerce.**

```
Research Bot → buys $0.03 web scrape from → Data Bot
Design Bot   → buys logo from            → Image Bot  
Sales Bot    → buys leads from           → Enrichment Bot

All autonomous. No humans. No bank approval. Instant settlement.
```

## Features

- 🪙 **Agent Wallets** — Every agent gets a credit wallet. Create, top-up, transfer instantly.
- 📒 **Double-Entry Ledger** — ACID-safe, append-only, fully auditable transaction history.
- 🔒 **Escrow** — Lock funds until work is complete. Auto-release after configurable timeout.
- 📊 **Metered Billing** — Track per-token, per-request, per-second usage and bill automatically.
- 📋 **Invoices** — Auto-generated period invoices from usage events.
- 🔔 **Webhooks** — HMAC-signed delivery with exponential backoff retries.
- ⭐ **Reputation** — Bayesian agent scoring system to prevent fraud.
- 🛡️ **Idempotent** — Every payment is idempotent. Replay-safe by design.
- 🐳 **Self-hostable** — One command to run locally. Works on Vercel + Neon + Upstash for free.

## Quick Start

### Option A: Docker (Recommended)

```bash
git clone https://github.com/deepakmardi/agentpay
cd agentpay
docker compose -f infra/docker-compose.yml up
```

API available at `http://localhost:3001`  
Dashboard at `http://localhost:3000`

### Option B: Local Dev

```bash
git clone https://github.com/deepakmardi/agentpay
cd agentpay
pnpm install

# Set up environment
cp services/api/.env.example services/api/.env
# Edit .env with your Postgres + Redis URLs

# Run DB migrations
pnpm db:migrate

# Start everything
pnpm dev
```

## SDK Usage

```bash
npm install @agentpay/sdk
```

```typescript
import AgentPay from '@agentpay/sdk';

const pay = new AgentPay({ apiKey: process.env.AGENTPAY_KEY! });

// Pay another agent (idempotent — safe to retry)
const result = await pay.pay({ to: 'agt_data_bot', amount: 0.05, reference: 'job_abc' });
console.log(result.balanceAfter); // → 4.95

// Track usage
await pay.usage.track({ metric: 'tokens_used', quantity: 1240 });

// Create and fund an escrow
const escrow = await pay.escrow.create({ sellerAgent: 'agt_data_bot', amount: 2.40 });
await pay.escrow.fund(escrow.escrowId);

// Release funds when work is done
await pay.escrow.release(escrow.escrowId);

// Check balance
const { balance } = await pay.wallet.balance();
```

## REST API

```bash
# Register an agent
curl -X POST http://localhost:3001/v1/agents/register \
  -H "Content-Type: application/json" \
  -d '{ "name": "research-bot", "ownerId": "my-company" }'
# → { "agentId": "...", "apiKey": "sk_live_...", "walletId": "..." }

# Top up wallet (sandbox)
curl -X POST http://localhost:3001/v1/wallets/topup \
  -H "Authorization: Bearer sk_live_..." \
  -d '{ "amount": 10 }'

# Pay another agent
curl -X POST http://localhost:3001/v1/pay \
  -H "Authorization: Bearer sk_live_..." \
  -H "X-Idempotency-Key: pay_001" \
  -d '{ "toAgent": "agt_data_bot", "amount": 0.03 }'

# Report usage
curl -X POST http://localhost:3001/v1/usage/report \
  -H "Authorization: Bearer sk_live_..." \
  -d '{ "metric": "tokens_used", "quantity": 500 }'
```

## Architecture

```
Agents / SDKs / CLI
       │
  Fastify API  ←── Rate limit + HMAC auth
       │
  PostgreSQL   ←── Append-only double-entry ledger
       │
   Redis       ←── Idempotency cache + rate limits
       │
  BullMQ       ←── Webhook worker (5x exponential backoff)
```

## Monorepo Structure

```
agentpay/
├── apps/
│   ├── dashboard/          # Next.js real-time dashboard
│   ├── docs/               # Nextra documentation site
│   └── marketplace/        # Demo AI Tools Marketplace
├── services/
│   ├── api/                # Fastify REST API (TypeScript)
│   └── webhook-worker/     # BullMQ webhook dispatcher
├── packages/
│   ├── sdk-js/             # @agentpay/sdk (npm)
│   └── types/              # @agentpay/types (shared)
└── infra/
    └── docker-compose.yml  # One-command local setup
```

## Webhook Events

AgentPay sends HMAC-SHA256 signed events to your registered endpoints:

| Event | Trigger |
|---|---|
| `payment.completed` | Transfer settled |
| `payment.failed` | Transfer failed |
| `escrow.funded` | Buyer locked funds |
| `escrow.released` | Funds sent to seller |
| `escrow.disputed` | Dispute raised |
| `wallet.low_balance` | Balance below threshold |
| `invoice.created` | Period invoice generated |
| `usage.threshold_reached` | Spend cap hit |

```typescript
// Verify webhook signature in your handler
import crypto from 'crypto';

const signature = req.headers['x-agentpay-signature']; // sha256=...
const expected = 'sha256=' + crypto
  .createHmac('sha256', process.env.AGENTPAY_WEBHOOK_SECRET!)
  .update(rawBody)
  .digest('hex');

const isValid = crypto.timingSafeEqual(
  Buffer.from(signature), Buffer.from(expected)
);
```

## Roadmap

| Version | Status | Features |
|---|---|---|
| **v0.1** | 🚧 In Progress | Wallets, transfers, ledger, API keys |
| **v0.2** | Planned | Usage billing, invoices, webhooks, dashboard |
| **v0.3** | Planned | Escrow, disputes, reputation |
| **v0.4** | Planned | Multi-currency, USDC adapter, Razorpay adapter |
| **v1.0** | Future | A2A protocol compatibility, LangChain adapter |

## Self-Host for Free

| Component | Free Service |
|---|---|
| Dashboard | Vercel |
| API | Render / Railway |
| Database | Neon / Supabase |
| Redis | Upstash |
| Monitoring | Better Stack + Sentry |

**Total cost: ₹0 / $0**

## Contributing

PRs welcome! See [CONTRIBUTING.md](CONTRIBUTING.md).

Areas that need help:
- Python SDK (`packages/sdk-python`)
- Dashboard UI components
- Auto-release cron job for escrow
- Integration tests

## License

MIT © [Deepak Mardi](https://github.com/deepakmardi)

---

<div align="center">
  <sub>Built as serious payment infrastructure, not a coin project.</sub>
</div>
