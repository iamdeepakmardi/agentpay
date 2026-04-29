import { Redis } from "ioredis";

const REDIS_URL = process.env.REDIS_URL ?? "redis://localhost:6379";

export const redis = new Redis(REDIS_URL, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: false,
});

redis.on("error", (err) => {
  console.error("[Redis] Connection error:", err.message);
});

redis.on("connect", () => {
  console.info("[Redis] Connected");
});

// Idempotency key helpers (24h TTL)
const IDEMPOTENCY_TTL = 60 * 60 * 24; // 24 hours in seconds

export async function getIdempotencyResponse(
  key: string,
): Promise<unknown | null> {
  const cached = await redis.get(`idempotency:${key}`);
  return cached ? JSON.parse(cached) : null;
}

export async function setIdempotencyResponse(
  key: string,
  response: unknown,
): Promise<void> {
  await redis.setex(
    `idempotency:${key}`,
    IDEMPOTENCY_TTL,
    JSON.stringify(response),
  );
}

// Balance cache helpers (short TTL — read-through cache)
const BALANCE_TTL = 5; // 5 seconds

export async function getCachedBalance(
  walletId: string,
): Promise<string | null> {
  return redis.get(`balance:${walletId}`);
}

export async function setCachedBalance(
  walletId: string,
  balance: string,
): Promise<void> {
  await redis.setex(`balance:${walletId}`, BALANCE_TTL, balance);
}

export async function invalidateBalanceCache(walletId: string): Promise<void> {
  await redis.del(`balance:${walletId}`);
}
