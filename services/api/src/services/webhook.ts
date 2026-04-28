import { Queue } from 'bullmq';
import { redis } from '../db/redis.js';
import type { WebhookEventType } from '@agentpay/types';

const webhookQueue = new Queue('webhooks', {
  connection: redis,
  defaultJobOptions: {
    attempts: 5,
    backoff: {
      type: 'exponential',
      delay: 5_000, // 5s → 10s → 20s → 40s → 80s
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

/**
 * Enqueue a webhook delivery job.
 * The worker (services/webhook-worker) handles the actual HTTP delivery.
 */
export async function enqueueWebhook(
  agentId: string,
  eventType: WebhookEventType,
  data: unknown,
): Promise<void> {
  await webhookQueue.add(
    eventType,
    {
      agentId,
      eventType,
      data,
      createdAt: new Date().toISOString(),
    },
    {
      jobId: `webhook_${agentId}_${eventType}_${Date.now()}`,
    },
  );
}
