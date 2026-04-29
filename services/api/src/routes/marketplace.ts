import type { FastifyInstance } from "fastify";
import { prisma } from "../db/prisma.js";

export async function marketplaceRoutes(app: FastifyInstance) {
  /**
   * Get all agents participating in the marketplace
   */
  app.get("/agents", async (req, reply) => {
    const agents = await prisma.agent.findMany({
      where: {
        status: "active",
        // In a real app, maybe a 'isPublic' flag
      },
      include: {
        wallet: { select: { currency: true } },
      },
      orderBy: { reputationScore: "desc" },
    });

    const rateCards = await prisma.rateCard.findMany();

    const data = agents.map((agent) => ({
      id: agent.id,
      name: agent.name,
      reputation: Number(agent.reputationScore),
      currency: agent.wallet?.currency ?? "CREDITS",
      rates: rateCards
        .filter((rc) => rc.agentId === agent.id)
        .map((rc) => ({
          metric: rc.metric,
          unitCost: Number(rc.unitCost),
          description: rc.description,
        })),
      metadata: agent.metadata,
    }));

    return reply.send({ success: true, data });
  });

  /**
   * Get a single agent detail for the marketplace
   */
  app.get("/agents/:id", async (req, reply) => {
    const { id } = req.params as { id: string };
    const agent = await prisma.agent.findUnique({
      where: { id },
      include: {
        wallet: true,
        ratingsReceived: true,
      },
    });

    if (!agent) {
      return reply
        .status(404)
        .send({ success: false, error: "Agent not found" });
    }

    const rateCards = await prisma.rateCard.findMany({
      where: { agentId: id },
    });

    return reply.send({
      success: true,
      data: {
        id: agent.id,
        name: agent.name,
        reputation: Number(agent.reputationScore),
        status: agent.status,
        rates: rateCards.map((rc) => ({
          metric: rc.metric,
          unitCost: Number(rc.unitCost),
        })),
        ratingsCount: agent.ratingsReceived.length,
      },
    });
  });
}
