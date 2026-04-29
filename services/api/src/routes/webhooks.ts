import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { prisma } from "../db/prisma.js";
import { requireApiKey } from "../middleware/auth.js";
import { generateWebhookSecret, hashApiKey } from "../middleware/crypto.js";

const CreateWebhookSchema = z.object({
  url: z.string().url(),
  events: z.array(z.string()).min(1),
});

export async function webhookRoutes(app: FastifyInstance) {
  // POST /v1/webhooks — register endpoint
  app.post("/", { preHandler: requireApiKey }, async (req, reply) => {
    const body = CreateWebhookSchema.safeParse(req.body);
    if (!body.success)
      return reply
        .status(400)
        .send({
          success: false,
          error: { code: "VALIDATION_ERROR", message: body.error.message },
        });

    const secret = generateWebhookSecret();
    const secretHash = hashApiKey(secret); // store hash, return plaintext once

    const endpoint = await prisma.webhookEndpoint.create({
      data: {
        agentId: req.agentId,
        url: body.data.url,
        secretHash,
        events: body.data.events,
      },
    });

    return reply.status(201).send({
      success: true,
      data: {
        endpointId: endpoint.id,
        url: endpoint.url,
        events: endpoint.events,
        signingSecret: secret, // shown ONCE — verify with X-AgentPay-Signature header
        createdAt: endpoint.createdAt,
      },
    });
  });

  // GET /v1/webhooks — list endpoints
  app.get("/", { preHandler: requireApiKey }, async (req, reply) => {
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: { agentId: req.agentId },
      select: {
        id: true,
        url: true,
        events: true,
        isActive: true,
        createdAt: true,
      },
    });
    return reply.send({ success: true, data: endpoints });
  });

  // DELETE /v1/webhooks/:id — deactivate endpoint
  app.delete("/:id", { preHandler: requireApiKey }, async (req, reply) => {
    const { id } = req.params as { id: string };
    const endpoint = await prisma.webhookEndpoint.findUnique({ where: { id } });
    if (!endpoint || endpoint.agentId !== req.agentId) {
      return reply
        .status(404)
        .send({
          success: false,
          error: { code: "NOT_FOUND", message: "Webhook endpoint not found" },
        });
    }
    await prisma.webhookEndpoint.update({
      where: { id },
      data: { isActive: false },
    });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // GET /v1/webhooks/deliveries — delivery log
  app.get("/deliveries", { preHandler: requireApiKey }, async (req, reply) => {
    const myEndpoints = await prisma.webhookEndpoint.findMany({
      where: { agentId: req.agentId },
      select: { id: true },
    });
    const endpointIds = myEndpoints.map((e) => e.id);

    const deliveries = await prisma.webhookDelivery.findMany({
      where: { endpointId: { in: endpointIds } },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    return reply.send({ success: true, data: deliveries });
  });
}
