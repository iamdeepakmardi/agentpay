import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { generateApiKey } from "../middleware/crypto.js";
import { requireApiKey } from "../middleware/auth.js";

const RegisterSchema = z.object({
  name: z.string().min(1).max(100),
  ownerId: z.string().min(1),
  metadata: z.record(z.unknown()).optional().default({}),
});

export async function agentRoutes(app: FastifyInstance) {
  // POST /v1/agents/register
  app.post("/register", async (req, reply) => {
    const body = RegisterSchema.safeParse(req.body);
    if (!body.success) {
      return reply.status(400).send({
        success: false,
        error: { code: "VALIDATION_ERROR", message: body.error.message },
      });
    }

    const { name, ownerId, metadata } = body.data;
    const { plaintext, hash } = generateApiKey();

    // Create agent + wallet + api key atomically
    const agent = await prisma.$transaction(async (tx) => {
      const agent = await tx.agent.create({
        data: {
          name,
          ownerId,
          apiKeyHash: hash,
          metadata: metadata as any,
          wallet: { create: { currency: "CREDITS" } },
          apiKeys: { create: { keyHash: hash, name: "default" } },
        },
        include: { wallet: true },
      });
      return agent;
    });

    return reply.status(201).send({
      success: true,
      data: {
        agentId: agent.id,
        apiKey: plaintext, // shown ONCE — not stored in plaintext
        walletId: agent.wallet!.id,
        name: agent.name,
        reputationScore: agent.reputationScore,
        createdAt: agent.createdAt,
      },
    });
  });

  // GET /v1/agents/me — get own agent profile
  app.get("/me", { preHandler: requireApiKey }, async (req, reply) => {
    const agent = await prisma.agent.findUnique({
      where: { id: req.agentId },
      include: { wallet: true },
    });

    if (!agent)
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Agent not found" },
        });

    return reply.send({
      success: true,
      data: {
        agentId: agent.id,
        name: agent.name,
        ownerId: agent.ownerId,
        reputationScore: agent.reputationScore,
        status: agent.status,
        metadata: agent.metadata,
        walletId: agent.wallet?.id,
        balance: agent.wallet?.balance,
        createdAt: agent.createdAt,
      },
    });
  });

  // GET /v1/agents/:id — public profile (no auth)
  app.get("/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const agent = await prisma.agent.findUnique({ where: { id } });
    if (!agent || agent.status === "deleted") {
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Agent not found" },
        });
    }

    return reply.send({
      success: true,
      data: {
        agentId: agent.id,
        name: agent.name,
        reputationScore: agent.reputationScore,
        status: agent.status,
        createdAt: agent.createdAt,
      },
    });
  });
}
