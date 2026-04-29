import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";
import { getCachedBalance, setCachedBalance } from "../db/redis.js";

export async function walletRoutes(app: FastifyInstance) {
  // GET /v1/wallets/balance
  app.get("/balance", { preHandler: requireApiKey }, async (req, reply) => {
    // Try cache first (5s TTL)
    const cached = await getCachedBalance(req.walletId);
    if (cached) {
      return reply.send({
        success: true,
        data: { balance: cached, currency: "CREDITS", cached: true },
      });
    }

    const wallet = await prisma.wallet.findUniqueOrThrow({
      where: { id: req.walletId },
    });
    const balance = wallet.balance.toString();
    await setCachedBalance(req.walletId, balance);

    return reply.send({
      success: true,
      data: {
        walletId: wallet.id,
        balance,
        currency: wallet.currency,
        cached: false,
      },
    });
  });

  // GET /v1/wallets/transactions — paginated ledger history
  app.get(
    "/transactions",
    { preHandler: requireApiKey },
    async (req, reply) => {
      const { page = "1", pageSize = "20" } = req.query as Record<
        string,
        string
      >;
      const skip = (parseInt(page) - 1) * parseInt(pageSize);

      const [entries, total] = await Promise.all([
        prisma.ledgerEntry.findMany({
          where: { walletId: req.walletId },
          orderBy: { createdAt: "desc" },
          skip,
          take: parseInt(pageSize),
        }),
        prisma.ledgerEntry.count({ where: { walletId: req.walletId } }),
      ]);

      return reply.send({
        success: true,
        data: {
          items: entries,
          total,
          page: parseInt(page),
          pageSize: parseInt(pageSize),
          hasMore: skip + entries.length < total,
        },
      });
    },
  );

  // POST /v1/wallets/topup — add credits (sandbox: no real money)
  app.post("/topup", { preHandler: requireApiKey }, async (req, reply) => {
    const body = z
      .object({ amount: z.number().positive().max(10_000) })
      .safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const { amount } = body.data;

    const wallet = await prisma.$transaction(async (tx) => {
      const w = await tx.wallet.update({
        where: { id: req.walletId },
        data: { balance: { increment: amount } },
      });

      await tx.ledgerEntry.create({
        data: {
          walletId: req.walletId,
          transactionId: `topup_${Date.now()}`,
          entryType: "credit",
          amount,
          balanceAfter: Number(w.balance),
          description: "Sandbox top-up",
        },
      });

      return w;
    });

    return reply.send({
      success: true,
      data: {
        walletId: wallet.id,
        balance: wallet.balance.toString(),
        currency: wallet.currency,
      },
    });
  });
}
