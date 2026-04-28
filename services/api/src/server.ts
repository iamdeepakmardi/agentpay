import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import { agentRoutes } from './routes/agents.js';
import { walletRoutes } from './routes/wallets.js';
import { payRoutes } from './routes/pay.js';
import { escrowRoutes } from './routes/escrow.js';
import { usageRoutes } from './routes/usage.js';
import { invoiceRoutes } from './routes/invoices.js';
import { webhookRoutes } from './routes/webhooks.js';
import { ratingRoutes } from './routes/ratings.js';
import { statsRoutes } from './routes/stats.js';
import { adminRoutes } from './routes/admin.js';
import { marketplaceRoutes } from './routes/marketplace.js';
import { redis } from './db/redis.js';

const PORT = parseInt(process.env.PORT ?? '3001', 10);
const HOST = process.env.HOST ?? '0.0.0.0';

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
      transport:
        process.env.NODE_ENV !== 'production'
          ? { target: 'pino-pretty' }
          : undefined,
    },
    requestTimeout: 30_000,
  });

  // ── Security ────────────────────────────────────────────────
  await app.register(helmet, { global: true });
  await app.register(cors, {
    origin: process.env.ALLOWED_ORIGINS?.split(',') ?? '*',
  });

  // ── Rate Limiting ────────────────────────────────────────────
  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    redis,
    keyGenerator: (req) =>
      req.headers['x-api-key'] as string ?? req.ip,
  });

  // ── Health ───────────────────────────────────────────────────
  app.get('/health', async () => ({
    status: 'ok',
    version: '0.1.0',
    ts: new Date().toISOString(),
  }));

  // ── API Routes ───────────────────────────────────────────────
  await app.register(agentRoutes,  { prefix: '/v1/agents'   });
  await app.register(walletRoutes, { prefix: '/v1/wallets'  });
  await app.register(payRoutes,    { prefix: '/v1'          });
  await app.register(escrowRoutes, { prefix: '/v1/escrow'   });
  await app.register(usageRoutes,  { prefix: '/v1/usage'    });
  await app.register(invoiceRoutes,{ prefix: '/v1/invoices' });
  await app.register(webhookRoutes,{ prefix: '/v1/webhooks' });
  await app.register(ratingRoutes, { prefix: '/v1/ratings'  });
  await app.register(statsRoutes,  { prefix: '/v1'          });
  await app.register(adminRoutes,  { prefix: '/v1/admin'    });
  await app.register(marketplaceRoutes, { prefix: '/v1/marketplace' });

  // ── Global Error Handler ─────────────────────────────────────
  app.setErrorHandler((error, _req, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode ?? 500;
    reply.status(statusCode).send({
      success: false,
      error: {
        code: error.code ?? 'INTERNAL_ERROR',
        message: error.message ?? 'An unexpected error occurred',
      },
    });
  });

  return app;
}

async function start() {
  const app = await buildApp();
  try {
    await app.listen({ port: PORT, host: HOST });
    app.log.info(`AgentPay API listening on ${HOST}:${PORT}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

start();
