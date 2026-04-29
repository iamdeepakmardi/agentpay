import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";

const ReportSchema = z.object({
  metric: z.string().min(1),
  quantity: z.number().positive(),
  reference: z.string().optional(),
});

export async function usageRoutes(app: FastifyInstance) {
  // POST /v1/usage/report
  app.post("/report", { preHandler: requireApiKey }, async (req, reply) => {
    const body = ReportSchema.safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const { metric, quantity, reference } = body.data;

    // Look up unit cost from rate card for this agent's metric
    const rateCard = await prisma.rateCard.findUnique({
      where: { agentId_metric: { agentId: req.agentId, metric } },
    });

    const unitCost = rateCard ? Number(rateCard.unitCost) : 0;
    const totalCost = unitCost * quantity;

    const event = await prisma.usageEvent.create({
      data: {
        agentId: req.agentId,
        metric,
        quantity,
        unitCost,
        totalCost,
        reference,
      },
    });

    // Deduct from wallet if there's a cost
    if (totalCost > 0) {
      await prisma.wallet.update({
        where: { agentId: req.agentId },
        data: { balance: { decrement: totalCost } },
      });
    }

    // Get running total this billing period
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const runningTotal = await prisma.usageEvent.aggregate({
      where: { agentId: req.agentId, createdAt: { gte: periodStart } },
      _sum: { totalCost: true },
    });

    return reply.status(202).send({
      success: true,
      data: {
        eventId: event.id,
        metric,
        quantity,
        unitCost,
        costCharged: totalCost,
        runningTotal: Number(runningTotal._sum.totalCost ?? 0),
        createdAt: event.createdAt,
      },
    });
  });

  // GET /v1/usage/summary — current period summary
  app.get("/summary", { preHandler: requireApiKey }, async (req, reply) => {
    const now = new Date();
    const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [events, byMetric] = await Promise.all([
      prisma.usageEvent.count({
        where: { agentId: req.agentId, createdAt: { gte: periodStart } },
      }),
      prisma.usageEvent.groupBy({
        by: ["metric"],
        where: { agentId: req.agentId, createdAt: { gte: periodStart } },
        _sum: { quantity: true, totalCost: true },
      }),
    ]);

    return reply.send({
      success: true,
      data: {
        periodStart,
        periodEnd: new Date(now.getFullYear(), now.getMonth() + 1, 0),
        totalEvents: events,
        breakdown: byMetric.map((m) => ({
          metric: m.metric,
          totalQuantity: Number(m._sum.quantity ?? 0),
          totalCost: Number(m._sum.totalCost ?? 0),
        })),
      },
    });
  });
}
