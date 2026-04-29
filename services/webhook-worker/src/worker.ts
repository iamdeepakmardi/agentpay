import { Worker } from "bullmq";
import { PrismaClient } from "@prisma/client";
import { Redis } from "ioredis";
import crypto from "crypto";

const redis = new Redis(process.env.REDIS_URL ?? "redis://localhost:6379", {
  maxRetriesPerRequest: null, // required by BullMQ
});

const prisma = new PrismaClient();

/**
 * Webhook Worker
 *
 * Processes jobs from the "webhooks" BullMQ queue.
 * For each job:
 *   1. Find all active webhook endpoints for the agent + event type
 *   2. Sign the payload with HMAC-SHA256
 *   3. POST to the endpoint URL
 *   4. Record delivery status and HTTP response code
 *   5. On failure: BullMQ retries with exponential backoff (max 5 attempts)
 */
const worker = new Worker(
  "webhooks",
  async (job) => {
    const { agentId, eventType, data, createdAt } = job.data as {
      agentId: string;
      eventType: string;
      data: unknown;
      createdAt: string;
    };

    // Find matching active endpoints
    const endpoints = await prisma.webhookEndpoint.findMany({
      where: {
        agentId,
        isActive: true,
        events: { has: eventType },
      },
    });

    if (endpoints.length === 0) return;

    const payload = JSON.stringify({
      id: job.id,
      type: eventType,
      data,
      createdAt,
    });

    for (const endpoint of endpoints) {
      const signature = crypto
        .createHmac("sha256", endpoint.secretHash) // note: in prod store plaintext secret or decrypt
        .update(payload)
        .digest("hex");

      let httpStatus: number | null = null;
      let deliveryStatus = "failed";

      try {
        const res = await fetch(endpoint.url, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-AgentPay-Signature": `sha256=${signature}`,
            "X-AgentPay-Event": eventType,
            "User-Agent": "AgentPay-Webhooks/0.1.0",
          },
          body: payload,
          signal: AbortSignal.timeout(10_000), // 10s timeout
        });

        httpStatus = res.status;
        deliveryStatus = res.ok ? "delivered" : "failed";
      } catch (err) {
        console.error(
          `[webhook-worker] Delivery failed to ${endpoint.url}:`,
          (err as Error).message,
        );
      }

      // Record delivery attempt
      await prisma.webhookDelivery.create({
        data: {
          endpointId: endpoint.id,
          eventType,
          payload: JSON.parse(payload),
          status: deliveryStatus,
          httpStatus,
          attempts: job.attemptsMade + 1,
          lastAttemptAt: new Date(),
          nextRetryAt:
            deliveryStatus === "failed" && job.attemptsMade < 4
              ? new Date(Date.now() + 5_000 * Math.pow(2, job.attemptsMade))
              : null,
        },
      });

      if (deliveryStatus === "failed") {
        throw new Error(`Delivery failed with HTTP ${httpStatus ?? "timeout"}`);
      }
    }
  },
  {
    connection: redis,
    concurrency: 10,
  },
);

worker.on("completed", (job) => {
  console.info(`[webhook-worker] ✓ Job ${job.id} (${job.name}) completed`);
});

worker.on("failed", (job, err) => {
  console.error(
    `[webhook-worker] ✗ Job ${job?.id} failed (attempt ${job?.attemptsMade}):`,
    err.message,
  );
});

console.info("[webhook-worker] Started. Listening for jobs...");
