import type { FastifyInstance } from "fastify";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";

export async function invoiceRoutes(app: FastifyInstance) {
  // GET /v1/invoices — list invoices for authenticated agent
  app.get("/", { preHandler: requireApiKey }, async (req, reply) => {
    const invoices = await prisma.invoice.findMany({
      where: { agentId: req.agentId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    return reply.send({ success: true, data: invoices });
  });

  // GET /v1/invoices/:id
  app.get("/:id", { preHandler: requireApiKey }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const invoice = await prisma.invoice.findUnique({ where: { id } });
    if (!invoice || invoice.agentId !== req.agentId) {
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Invoice not found" },
        });
    }
    return reply.send({ success: true, data: invoice });
  });

  // POST /v1/invoices/close-period — manually close current period and generate invoice
  app.post(
    "/close-period",
    { preHandler: requireApiKey },
    async (req, reply) => {
      const now = new Date();
      const periodStart = new Date(now.getFullYear(), now.getMonth(), 1);
      const periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0);

      const usageByMetric = await prisma.usageEvent.groupBy({
        by: ["metric"],
        where: {
          agentId: req.agentId,
          createdAt: { gte: periodStart, lte: periodEnd },
        },
        _sum: { quantity: true, totalCost: true },
      });

      const lineItems = usageByMetric.map((m) => ({
        description: m.metric,
        metric: m.metric,
        quantity: Number(m._sum.quantity ?? 0),
        unitCost: 0, // resolved at event time
        total: Number(m._sum.totalCost ?? 0),
      }));

      const total = lineItems.reduce((sum, li) => sum + li.total, 0);

      const invoice = await prisma.invoice.create({
        data: {
          agentId: req.agentId,
          periodStart,
          periodEnd,
          lineItems,
          total,
          status: "issued",
        },
      });

      return reply.status(201).send({ success: true, data: invoice });
    },
  );
}
