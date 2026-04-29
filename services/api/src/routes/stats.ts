import type { FastifyInstance } from "fastify";
import { prisma } from "../db/prisma.js";

/**
 * Platform-level stats endpoint (no auth required for demo)
 * In production: protect with admin API key
 */
export async function statsRoutes(app: FastifyInstance) {
  app.get("/stats", async (_req, reply) => {
    const [
      totalAgents,
      activeAgents,
      totalTransactions,
      totalVolume,
      openEscrows,
      recentTransactions,
      txByDay,
    ] = await Promise.all([
      prisma.agent.count(),
      prisma.agent.count({ where: { status: "active" } }),
      prisma.transaction.count({ where: { status: "completed" } }),
      prisma.transaction.aggregate({
        where: { status: "completed" },
        _sum: { amount: true },
      }),
      prisma.escrow.count({
        where: { status: { in: ["created", "funded", "work_submitted"] } },
      }),
      prisma.transaction.findMany({
        where: { status: "completed" },
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          fromWallet: { include: { agent: { select: { name: true } } } },
          toWallet: { include: { agent: { select: { name: true } } } },
        },
      }),
      // Volume per day for last 7 days
      prisma.$queryRaw<{ day: string; volume: number; count: number }[]>`
        SELECT
          DATE_TRUNC('day', "createdAt") AS day,
          SUM(amount)::float             AS volume,
          COUNT(*)::int                  AS count
        FROM "Transaction"
        WHERE status = 'completed'
          AND "createdAt" >= NOW() - INTERVAL '7 days'
        GROUP BY day
        ORDER BY day ASC
      `,
    ]);

    return reply.send({
      success: true,
      data: {
        totalAgents,
        activeAgents,
        totalTransactions,
        totalVolume: Number(totalVolume._sum.amount ?? 0),
        openEscrows,
        recentTransactions: recentTransactions.map((t) => ({
          id: t.id,
          from: t.fromWallet?.agent?.name ?? "platform",
          to: t.toWallet?.agent?.name ?? "platform",
          amount: Number(t.amount),
          currency: t.currency,
          status: t.status,
          reference: t.reference,
          createdAt: t.createdAt,
        })),
        txByDay: txByDay.map((d) => ({
          day: new Date(d.day).toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          }),
          volume: d.volume,
          count: d.count,
        })),
      },
    });
  });
}
