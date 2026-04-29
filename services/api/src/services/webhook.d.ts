import type { WebhookEventType } from "@agentpay/types";
/**
 * Enqueue a webhook delivery job.
 * The worker (services/webhook-worker) handles the actual HTTP delivery.
 */
export declare function enqueueWebhook(
  agentId: string,
  eventType: WebhookEventType,
  data: unknown,
): Promise<void>;
