"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redis = void 0;
exports.getIdempotencyResponse = getIdempotencyResponse;
exports.setIdempotencyResponse = setIdempotencyResponse;
exports.getCachedBalance = getCachedBalance;
exports.setCachedBalance = setCachedBalance;
exports.invalidateBalanceCache = invalidateBalanceCache;
const ioredis_1 = __importDefault(require("ioredis"));
const REDIS_URL = process.env.REDIS_URL ?? 'redis://localhost:6379';
exports.redis = new ioredis_1.default(REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
});
exports.redis.on('error', (err) => {
    console.error('[Redis] Connection error:', err.message);
});
exports.redis.on('connect', () => {
    console.info('[Redis] Connected');
});
// Idempotency key helpers (24h TTL)
const IDEMPOTENCY_TTL = 60 * 60 * 24; // 24 hours in seconds
async function getIdempotencyResponse(key) {
    const cached = await exports.redis.get(`idempotency:${key}`);
    return cached ? JSON.parse(cached) : null;
}
async function setIdempotencyResponse(key, response) {
    await exports.redis.setex(`idempotency:${key}`, IDEMPOTENCY_TTL, JSON.stringify(response));
}
// Balance cache helpers (short TTL — read-through cache)
const BALANCE_TTL = 5; // 5 seconds
async function getCachedBalance(walletId) {
    return exports.redis.get(`balance:${walletId}`);
}
async function setCachedBalance(walletId, balance) {
    await exports.redis.setex(`balance:${walletId}`, BALANCE_TTL, balance);
}
async function invalidateBalanceCache(walletId) {
    await exports.redis.del(`balance:${walletId}`);
}
//# sourceMappingURL=redis.js.map