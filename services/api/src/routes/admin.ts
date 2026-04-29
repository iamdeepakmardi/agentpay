import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";

/**
 * Platform admin routes — no per-agent auth for demo
 * In production: protect with a platform master API key
 */
export async function adminRoutes(app: FastifyInstance) {
  // ── Agents ──────────────────────────────────────────────────

  app.get("/agents", async (req, reply) => {
    const {
      page = "1",
      pageSize = "20",
      status,
    } = req.query as Record<string, string>;
    const skip = (parseInt(page) - 1) * parseInt(pageSize);

    const where = status
      ? { status: status as "active" | "suspended" | "deleted" }
      : {};

    const [agents, total] = await Promise.all([
      prisma.agent.findMany({
        where,
        include: {
          wallet: { select: { id: true, balance: true, currency: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: parseInt(pageSize),
      }),
      prisma.agent.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: agents.map((a) => ({
          id: a.id,
          name: a.name,
          ownerId: a.ownerId,
          reputationScore: a.reputationScore,
          status: a.status,
          metadata: a.metadata,
          wallet: a.wallet,
          createdAt: a.createdAt,
        })),
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        hasMore: skip + agents.length < total,
      },
    });
  });

  // ── Transactions ────────────────────────────────────────────

  app.get("/transactions", async (req, reply) => {
    const {
      page = "1",
      pageSize = "20",
      status,
    } = req.query as Record<string, string>;
    const skip = (parseInt(page) - 1) * parseInt(pageSize);
    const where = status ? { status: status as any } : {};

    const [txs, total] = await Promise.all([
      prisma.transaction.findMany({
        where,
        include: {
          fromWallet: { include: { agent: { select: { name: true } } } },
          toWallet: { include: { agent: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: parseInt(pageSize),
      }),
      prisma.transaction.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: txs.map((t) => ({
          id: t.id,
          from: t.fromWallet?.agent?.name ?? "platform",
          to: t.toWallet?.agent?.name ?? "platform",
          fromWalletId: t.fromWalletId,
          toWalletId: t.toWalletId,
          amount: Number(t.amount),
          currency: t.currency,
          status: t.status,
          reference: t.reference,
          idempotencyKey: t.idempotencyKey,
          createdAt: t.createdAt,
        })),
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        hasMore: skip + txs.length < total,
      },
    });
  });

  // ── Escrows ─────────────────────────────────────────────────

  app.get("/escrows", async (req, reply) => {
    const {
      page = "1",
      pageSize = "20",
      status,
    } = req.query as Record<string, string>;
    const skip = (parseInt(page) - 1) * parseInt(pageSize);
    const where = status ? { status: status as any } : {};

    const [escrows, total] = await Promise.all([
      prisma.escrow.findMany({
        where,
        include: {
          buyerAgent: { select: { name: true } },
          sellerAgent: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: parseInt(pageSize),
      }),
      prisma.escrow.count({ where }),
    ]);

    return reply.send({
      success: true,
      data: {
        items: escrows.map((e) => ({
          id: e.id,
          buyer: e.buyerAgent.name,
          seller: e.sellerAgent.name,
          buyerAgentId: e.buyerAgentId,
          sellerAgentId: e.sellerAgentId,
          amount: Number(e.amount),
          status: e.status,
          releaseAt: e.releaseAt,
          disputeReason: e.disputeReason,
          createdAt: e.createdAt,
        })),
        total,
        page: parseInt(page),
        pageSize: parseInt(pageSize),
        hasMore: skip + escrows.length < total,
      },
    });
  });

  // ── Rate Cards ──────────────────────────────────────────────

  app.get("/rate-cards/:agentId", async (req, reply) => {
    const { agentId } = req.params as { agentId: string };
    const cards = await prisma.rateCard.findMany({
      where: { agentId },
      orderBy: { metric: "asc" },
    });
    return reply.send({ success: true, data: cards });
  });

  const RateCardSchema = z.object({
    metric: z.string().min(1),
    unitCost: z.number().positive(),
    description: z.string().optional(),
  });

  app.post("/rate-cards/:agentId", async (req, reply) => {
    const { agentId } = req.params as { agentId: string };
    const body = RateCardSchema.safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const card = await prisma.rateCard.upsert({
      where: { agentId_metric: { agentId, metric: body.data.metric } },
      update: {
        unitCost: body.data.unitCost,
        description: body.data.description,
      },
      create: { agentId, ...body.data },
    });

    return reply.status(201).send({ success: true, data: card });
  });

  app.delete("/rate-cards/:agentId/:metric", async (req, reply) => {
    const { agentId, metric } = req.params as {
      agentId: string;
      metric: string;
    };
    await prisma.rateCard.deleteMany({ where: { agentId, metric } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // ── Wallets (all) ───────────────────────────────────────────

  app.get("/wallets", async (_req, reply) => {
    const wallets = await prisma.wallet.findMany({
      include: { agent: { select: { name: true, status: true } } },
      orderBy: { balance: "desc" },
    });

    return reply.send({
      success: true,
      data: wallets.map((w) => ({
        id: w.id,
        agentId: w.agentId,
        agentName: w.agent.name,
        agentStatus: w.agent.status,
        balance: Number(w.balance),
        currency: w.currency,
        updatedAt: w.updatedAt,
      })),
    });
  });
}
