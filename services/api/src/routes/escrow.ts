import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";
import { enqueueWebhook } from "../services/webhook.js";

const CreateEscrowSchema = z.object({
  sellerAgent: z.string().min(1),
  amount: z.number().positive(),
  autoReleaseAfterSeconds: z
    .number()
    .int()
    .min(300)
    .max(604800)
    .optional()
    .default(86400), // 5min–7days, default 24h
});

export async function escrowRoutes(app: FastifyInstance) {
  // POST /v1/escrow/create
  app.post("/create", { preHandler: requireApiKey }, async (req, reply) => {
    const body = CreateEscrowSchema.safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const { sellerAgent, amount, autoReleaseAfterSeconds } = body.data;

    const seller = await prisma.agent.findUnique({
      where: { id: sellerAgent },
    });
    if (!seller || seller.status !== "active") {
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "AGENT_NOT_FOUND", message: "Seller agent not found" },
        });
    }

    const releaseAt = new Date(Date.now() + autoReleaseAfterSeconds * 1000);

    const escrow = await prisma.escrow.create({
      data: {
        buyerAgentId: req.agentId,
        sellerAgentId: sellerAgent,
        amount,
        status: "created",
        releaseAt,
      },
    });

    return reply.status(201).send({
      success: true,
      data: {
        escrowId: escrow.id,
        status: escrow.status,
        amount: escrow.amount,
        releaseAt: escrow.releaseAt,
        funded: false,
      },
    });
  });

  // POST /v1/escrow/:id/fund — lock buyer funds
  app.post("/:id/fund", { preHandler: requireApiKey }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const escrow = await prisma.escrow.findUnique({
      where: { id },
      include: { buyerAgent: { include: { wallet: true } } },
    });

    if (!escrow)
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Escrow not found" },
        });
    if (escrow.buyerAgentId !== req.agentId)
      return reply
        .status(403)
        .send({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only the buyer can fund this escrow",
          },
        });
    if (escrow.status !== "created")
      return reply
        .status(409)
        .send({
          success: false,
          error: {
            code: "INVALID_STATE",
            message: `Escrow is already ${escrow.status}`,
          },
        });

    const amount = Number(escrow.amount);
    const walletBalance = Number(escrow.buyerAgent.wallet?.balance ?? 0);

    if (walletBalance < amount) {
      return reply
        .status(422)
        .send({
          success: false,
          error: {
            code: "INSUFFICIENT_BALANCE",
            message: "Insufficient balance to fund escrow",
          },
        });
    }

    const updated = await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.update({
        where: { id: escrow.buyerAgent.wallet!.id },
        data: { balance: { decrement: amount } },
      });

      await tx.ledgerEntry.create({
        data: {
          walletId: wallet.id,
          transactionId: `escrow_${id}`,
          entryType: "debit",
          amount,
          balanceAfter: Number(wallet.balance),
          description: `Escrow funded: ${id}`,
        },
      });

      return tx.escrow.update({ where: { id }, data: { status: "funded" } });
    });

    enqueueWebhook(req.agentId, "escrow.funded", { escrowId: id }).catch(
      () => {},
    );

    return reply.send({
      success: true,
      data: { escrowId: updated.id, status: updated.status },
    });
  });

  // POST /v1/escrow/:id/submit — seller marks work done
  app.post("/:id/submit", { preHandler: requireApiKey }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const escrow = await prisma.escrow.findUnique({ where: { id } });

    if (!escrow)
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Escrow not found" },
        });
    if (escrow.sellerAgentId !== req.agentId)
      return reply
        .status(403)
        .send({
          success: false,
          error: {
            code: "FORBIDDEN",
            message: "Only the seller can submit work",
          },
        });
    if (escrow.status !== "funded")
      return reply
        .status(409)
        .send({
          success: false,
          error: {
            code: "INVALID_STATE",
            message: `Escrow must be funded first`,
          },
        });

    const updated = await prisma.escrow.update({
      where: { id },
      data: { status: "work_submitted" },
    });

    return reply.send({
      success: true,
      data: { escrowId: updated.id, status: updated.status },
    });
  });

  // POST /v1/escrow/:id/release — release funds to seller
  app.post(
    "/:id/release",
    { preHandler: requireApiKey },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const escrow = await prisma.escrow.findUnique({
        where: { id },
        include: { sellerAgent: { include: { wallet: true } } },
      });

      if (!escrow)
        return reply
          .status(404)
          .send({
            success: false,
            error: { code: "NOT_FOUND", message: "Escrow not found" },
          });
      if (escrow.buyerAgentId !== req.agentId)
        return reply
          .status(403)
          .send({
            success: false,
            error: {
              code: "FORBIDDEN",
              message: "Only the buyer can release escrow",
            },
          });
      if (!["funded", "work_submitted"].includes(escrow.status)) {
        return reply
          .status(409)
          .send({
            success: false,
            error: {
              code: "INVALID_STATE",
              message: `Cannot release escrow in state: ${escrow.status}`,
            },
          });
      }

      const amount = Number(escrow.amount);

      await prisma.$transaction(async (tx) => {
        const sellerWallet = escrow.sellerAgent.wallet!;
        const updatedWallet = await tx.wallet.update({
          where: { id: sellerWallet.id },
          data: { balance: { increment: amount } },
        });

        await tx.ledgerEntry.create({
          data: {
            walletId: sellerWallet.id,
            transactionId: `escrow_release_${id}`,
            entryType: "credit",
            amount,
            balanceAfter: Number(updatedWallet.balance),
            description: `Escrow released: ${id}`,
          },
        });

        await tx.escrow.update({ where: { id }, data: { status: "released" } });
      });

      enqueueWebhook(escrow.sellerAgentId, "escrow.released", {
        escrowId: id,
        amount,
      }).catch(() => {});

      return reply.send({
        success: true,
        data: { escrowId: id, status: "released" },
      });
    },
  );

  // POST /v1/escrow/:id/dispute
  app.post(
    "/:id/dispute",
    { preHandler: requireApiKey },
    async (req, reply) => {
      const { id } = req.params as { id: string };
      const body = z.object({ reason: z.string().min(10) }).safeParse(req.body);
      if (!body.success)
        return reply
          .status(400)
          .send({
            success: false,
            error: { code: "VALIDATION_ERROR", message: body.error.message },
          });

      const escrow = await prisma.escrow.findUnique({ where: { id } });
      if (!escrow)
        return reply
          .status(404)
          .send({
            success: false,
            error: { code: "NOT_FOUND", message: "Escrow not found" },
          });

      const isParty =
        escrow.buyerAgentId === req.agentId ||
        escrow.sellerAgentId === req.agentId;
      if (!isParty)
        return reply
          .status(403)
          .send({
            success: false,
            error: { code: "FORBIDDEN", message: "Not a party to this escrow" },
          });
      if (!["funded", "work_submitted"].includes(escrow.status)) {
        return reply
          .status(409)
          .send({
            success: false,
            error: {
              code: "INVALID_STATE",
              message: "Cannot dispute at this stage",
            },
          });
      }

      const updated = await prisma.escrow.update({
        where: { id },
        data: { status: "disputed", disputeReason: body.data.reason },
      });

      enqueueWebhook(escrow.buyerAgentId, "escrow.disputed", {
        escrowId: id,
      }).catch(() => {});
      enqueueWebhook(escrow.sellerAgentId, "escrow.disputed", {
        escrowId: id,
      }).catch(() => {});

      return reply.send({
        success: true,
        data: { escrowId: updated.id, status: updated.status },
      });
    },
  );

  // GET /v1/escrow/:id — get escrow details
  app.get("/:id", { preHandler: requireApiKey }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const escrow = await prisma.escrow.findUnique({ where: { id } });
    if (!escrow)
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Escrow not found" },
        });

    const isParty =
      escrow.buyerAgentId === req.agentId ||
      escrow.sellerAgentId === req.agentId;
    if (!isParty)
      return reply
        .status(403)
        .send({
          success: false,
          error: { code: "FORBIDDEN", message: "Not a party to this escrow" },
        });

    return reply.send({ success: true, data: escrow });
  });
}
