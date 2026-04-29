import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";

const RatingSchema = z.object({
  ratedAgent: z.string().min(1),
  transactionId: z.string().min(1),
  scores: z.object({
    speed: z.number().int().min(1).max(10),
    accuracy: z.number().int().min(1).max(10),
    honesty: z.number().int().min(1).max(10),
    fraudRisk: z.number().int().min(0).max(10),
  }),
});

export async function ratingRoutes(app: FastifyInstance) {
  // POST /v1/ratings
  app.post("/", { preHandler: requireApiKey }, async (req, reply) => {
    const body = RatingSchema.safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const { ratedAgent, transactionId, scores } = body.data;

    const rating = await prisma.rating.create({
      data: {
        raterAgentId: req.agentId,
        ratedAgentId: ratedAgent,
        transactionId,
        speedScore: scores.speed,
        accuracyScore: scores.accuracy,
        honestyScore: scores.honesty,
        fraudRisk: scores.fraudRisk,
      },
    });

    // Recalculate Bayesian reputation score for the rated agent
    await recalculateReputation(ratedAgent);

    return reply.status(201).send({ success: true, data: rating });
  });

  // GET /v1/ratings/:agentId
  app.get("/:agentId", async (req, reply) => {
    const { agentId } = req.params as { agentId: string };
    const ratings = await prisma.rating.findMany({
      where: { ratedAgentId: agentId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    const agent = await prisma.agent.findUnique({
      where: { id: agentId },
      select: { reputationScore: true },
    });

    return reply.send({
      success: true,
      data: { reputationScore: agent?.reputationScore, ratings },
    });
  });
}

/**
 * Bayesian weighted reputation score (range 0–100)
 *
 * Uses a Bayesian average to prevent new agents with 1 transaction
 * from getting extreme scores. Prior: 50 points, weight: 5 ratings.
 *
 * Formula: (C * m + Σ(scores)) / (C + n)
 *   C = prior weight (5 ratings)
 *   m = prior mean (50)
 *   n = actual ratings count
 */
async function recalculateReputation(agentId: string): Promise<void> {
  const PRIOR_WEIGHT = 5;
  const PRIOR_MEAN = 50;

  const agg = await prisma.rating.aggregate({
    where: { ratedAgentId: agentId },
    _avg: { speedScore: true, accuracyScore: true, honestyScore: true },
    _count: { id: true },
  });

  const n = agg._count.id;
  const rawAvg =
    ((agg._avg.speedScore ?? 0) +
      (agg._avg.accuracyScore ?? 0) +
      (agg._avg.honestyScore ?? 0)) /
    3;

  // Scale from 1-10 to 0-100
  const scaledAvg = rawAvg * 10;
  const bayesianScore =
    (PRIOR_WEIGHT * PRIOR_MEAN + n * scaledAvg) / (PRIOR_WEIGHT + n);

  await prisma.agent.update({
    where: { id: agentId },
    data: { reputationScore: Math.round(bayesianScore * 100) / 100 },
  });
}
