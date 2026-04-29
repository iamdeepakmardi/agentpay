import Redis from "ioredis";
export declare const redis: Redis;
export declare function getIdempotencyResponse(
  key: string,
): Promise<unknown | null>;
export declare function setIdempotencyResponse(
  key: string,
  response: unknown,
): Promise<void>;
export declare function getCachedBalance(
  walletId: string,
): Promise<string | null>;
export declare function setCachedBalance(
  walletId: string,
  balance: string,
): Promise<void>;
export declare function invalidateBalanceCache(walletId: string): Promise<void>;
