import type { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../db/prisma.js';
import { hashApiKey } from './crypto.js';

declare module 'fastify' {
  interface FastifyRequest {
    agentId: string;
    walletId: string;
  }
}

/**
 * Fastify preHandler that validates the API key in
 * the `Authorization: Bearer sk_live_xxx` or `X-API-Key: sk_live_xxx` header.
 *
 * On success: attaches req.agentId and req.walletId
 * On failure: returns 401
 */
export async function requireApiKey(
  req: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  const rawKey =
    extractBearerToken(req.headers.authorization) ??
    (req.headers['x-api-key'] as string | undefined);

  if (!rawKey) {
    return reply.status(401).send({
      success: false,
      error: { code: 'MISSING_API_KEY', message: 'API key required' },
    });
  }

  const hash = hashApiKey(rawKey);

  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hash },
    include: {
      agent: {
        include: { wallet: true },
      },
    },
  });

  if (!apiKey || apiKey.revokedAt || apiKey.agent.status !== 'active') {
    return reply.status(401).send({
      success: false,
      error: { code: 'INVALID_API_KEY', message: 'Invalid or revoked API key' },
    });
  }

  // Fire-and-forget: update lastUsed
  prisma.apiKey
    .update({ where: { id: apiKey.id }, data: { lastUsed: new Date() } })
    .catch(() => {});

  req.agentId = apiKey.agent.id;
  req.walletId = apiKey.agent.wallet!.id;
}

function extractBearerToken(header?: string): string | undefined {
  if (!header?.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim() || undefined;
}
