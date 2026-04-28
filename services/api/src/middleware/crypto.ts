import crypto from 'crypto';

/**
 * Generate a new API key — format: sk_live_<32 random bytes hex>
 * Returns both the plaintext (shown once) and the hash (stored in DB)
 */
export function generateApiKey(): { plaintext: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  const plaintext = `sk_live_${raw}`;
  const hash = hashApiKey(plaintext);
  return { plaintext, hash };
}

/**
 * Hash an API key for storage — SHA-256, hex-encoded
 */
export function hashApiKey(key: string): string {
  return crypto.createHash('sha256').update(key).digest('hex');
}

/**
 * Verify a submitted API key against a stored hash
 */
export function verifyApiKey(submitted: string, storedHash: string): boolean {
  const submittedHash = hashApiKey(submitted);
  // Constant-time comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(submittedHash, 'hex'),
    Buffer.from(storedHash, 'hex'),
  );
}

/**
 * Generate a webhook HMAC signing secret — hex string
 */
export function generateWebhookSecret(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Sign a webhook payload using HMAC-SHA256
 */
export function signWebhookPayload(payload: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(payload).digest('hex');
}

/**
 * Verify an incoming webhook signature
 */
export function verifyWebhookSignature(
  payload: string,
  signature: string,
  secret: string,
): boolean {
  const expected = signWebhookPayload(payload, secret);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(expected, 'hex'),
      Buffer.from(signature, 'hex'),
    );
  } catch {
    return false;
  }
}
