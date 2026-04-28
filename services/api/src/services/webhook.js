"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.enqueueWebhook = enqueueWebhook;
const bullmq_1 = require("bullmq");
const redis_js_1 = require("../db/redis.js");
const webhookQueue = new bullmq_1.Queue('webhooks', {
    connection: redis_js_1.redis,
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
async function enqueueWebhook(agentId, eventType, data) {
    await webhookQueue.add(eventType, {
        agentId,
        eventType,
        data,
        createdAt: new Date().toISOString(),
    }, {
        jobId: `webhook_${agentId}_${eventType}_${Date.now()}`,
    });
}
//# sourceMappingURL=webhook.js.map