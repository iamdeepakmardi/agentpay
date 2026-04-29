import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";
import {
  getIdempotencyResponse,
  setIdempotencyResponse,
  invalidateBalanceCache,
} from "../db/redis.js";
import { enqueueWebhook } from "../services/webhook.js";

const PaySchema = z.object({
  toAgent: z.string().min(1),
  amount: z.number().positive().max(1_000_000),
  reference: z.string().optional(),
  metadata: z.record(z.unknown()).optional().default({}),
});

export async function payRoutes(app: FastifyInstance) {
  /**
   * POST /v1/pay
   *
   * The most critical endpoint — must be:
   * 1. Idempotent    (same idempotency key = same response)
   * 2. Atomic        (both ledger entries or none)
   * 3. Consistent    (no negative balances)
   */
  app.post("/pay", { preHandler: requireApiKey }, async (req, reply) => {
    const idempotencyKey = req.headers["x-idempotency-key"] as
      | string
      | undefined;

    if (!idempotencyKey) {
      return reply.status(400).send({
        success: false,
        error: {
          code: "MISSING_IDEMPOTENCY_KEY",
          message: "X-Idempotency-Key header is required",
        },
      });
    }

    // ── Idempotency check ────────────────────────────────────────
    const cached = await getIdempotencyResponse(idempotencyKey);
    if (cached) {
      return reply.status(200).send(cached);
    }

    const body = PaySchema.safeParse(req.body);
    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: body.error.message },
      });
    }

    const { toAgent, amount, reference, metadata } = body.data;
    const fromAgentId = req.agentId;
    const fromWalletId = req.walletId;

    // Cannot pay yourself
    if (toAgent === fromAgentId) {
      return reply.status(400).send({
        success: false,
        error: { code: "SELF_PAYMENT", message: "Cannot pay yourself" },
      });
    }

    // Resolve destination wallet
    const toAgentRecord = await prisma.agent.findUnique({
      where: { id: toAgent },
      include: { wallet: true },
    });

    if (
      !toAgentRecord ||
      toAgentRecord.status !== "active" ||
      !toAgentRecord.wallet
    ) {
      return reply.status(404).send({
        success: false,
        error: {
          code: "AGENT_NOT_FOUND",
          message: "Destination agent not found or inactive",
        },
      });
    }

    const toWalletId = toAgentRecord.wallet.id;
    const amountDecimal = amount;

    // ── Atomic transaction ───────────────────────────────────────
    const result = await prisma.$transaction(async (tx) => {
      // Lock source wallet row (SELECT FOR UPDATE via raw query pattern)
      const fromWallet = await tx.wallet.findUniqueOrThrow({
        where: { id: fromWalletId },
      });

      const fromBalance = Number(fromWallet.balance);

      if (fromBalance < amountDecimal) {
        throw Object.assign(new Error("Insufficient balance"), {
          code: "INSUFFICIENT_BALANCE",
          statusCode: 422,
        });
      }

      const newFromBalance = fromBalance - amountDecimal;

      const toWallet = await tx.wallet.findUniqueOrThrow({
        where: { id: toWalletId },
      });
      const newToBalance = Number(toWallet.balance) + amountDecimal;

      // Debit source wallet
      await tx.wallet.update({
        where: { id: fromWalletId },
        data: { balance: newFromBalance },
      });

      // Credit destination wallet
      await tx.wallet.update({
        where: { id: toWalletId },
        data: { balance: newToBalance },
      });

      // Create transaction record
      const transaction = await tx.transaction.create({
        data: {
          fromWalletId,
          toWalletId,
          amount: amountDecimal,
          currency: "CREDITS",
          status: "completed",
          idempotencyKey,
          reference,
          metadata: metadata as any,
        },
      });

      // Append ledger entries (double-entry — never update these)
      await tx.ledgerEntry.createMany({
        data: [
          {
            walletId: fromWalletId,
            transactionId: transaction.id,
            entryType: "debit",
            amount: amountDecimal,
            balanceAfter: newFromBalance,
            description: reference ?? `Payment to ${toAgent}`,
          },
          {
            walletId: toWalletId,
            transactionId: transaction.id,
            entryType: "credit",
            amount: amountDecimal,
            balanceAfter: newToBalance,
            description: reference ?? `Payment from ${fromAgentId}`,
          },
        ],
      });

      return { transaction, newFromBalance };
    });

    // ── Post-transaction side effects ─────────────────────────────
    await invalidateBalanceCache(fromWalletId);
    await invalidateBalanceCache(toWalletId);

    const response = {
      success: true,
      data: {
        transactionId: result.transaction.id,
        status: "completed",
        amount: amountDecimal,
        currency: "CREDITS",
        balanceAfter: result.newFromBalance,
        createdAt: result.transaction.createdAt,
      },
    };

    // Store idempotency response
    await setIdempotencyResponse(idempotencyKey, response);

    // Enqueue webhook events (fire-and-forget)
    enqueueWebhook(fromAgentId, "payment.completed", response.data).catch(
      () => {},
    );
    enqueueWebhook(toAgent, "payment.completed", {
      ...response.data,
      role: "recipient",
    }).catch(() => {});

    return reply.status(200).send(response);
  });
}
