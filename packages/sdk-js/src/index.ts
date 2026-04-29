import type {
  AgentRegistrationRequest,
  AgentRegistrationResponse,
  PayRequest,
  PayResponse,
  EscrowCreateRequest,
  Escrow,
  UsageReportRequest,
  UsageReportResponse,
  Wallet,
  ApiResponse,
} from "@agentpay/types";

export interface AgentPayConfig {
  apiKey: string;
  baseUrl?: string;
}

/**
 * AgentPay SDK
 *
 * @example
 * ```ts
 * import AgentPay from '@agentpay/sdk';
 *
 * const pay = new AgentPay({ apiKey: process.env.AGENTPAY_KEY! });
 *
 * // Pay another agent
 * const result = await pay.pay({ to: 'agt_bot_b', amount: 0.05 });
 *
 * // Track usage
 * await pay.usage.track({ metric: 'tokens_used', quantity: 1240 });
 *
 * // Create and fund escrow
 * const escrow = await pay.escrow.create({ sellerAgent: 'agt_data_bot', amount: 2.40 });
 * await pay.escrow.fund(escrow.escrowId);
 * ```
 */
export class AgentPay {
  private readonly apiKey: string;
  private readonly baseUrl: string;

  readonly wallet: WalletClient;
  readonly escrow: EscrowClient;
  readonly usage: UsageClient;

  constructor(config: AgentPayConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = config.baseUrl ?? "https://api.agentpay.dev";
    this.wallet = new WalletClient(this);
    this.escrow = new EscrowClient(this);
    this.usage = new UsageClient(this);
  }

  async request<T>(
    path: string,
    options: RequestInit & { idempotencyKey?: string } = {},
  ): Promise<T> {
    const { idempotencyKey, ...fetchOptions } = options;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${this.apiKey}`,
      ...(idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : {}),
      ...((fetchOptions.headers as Record<string, string>) ?? {}),
    };

    // Fastify errors if Content-Type is application/json but body is empty
    if (
      ["POST", "PUT", "PATCH"].includes(fetchOptions.method ?? "GET") &&
      !fetchOptions.body
    ) {
      fetchOptions.body = JSON.stringify({});
    }

    const res = await fetch(`${this.baseUrl}${path}`, {
      ...fetchOptions,
      headers,
    });

    const json = (await res.json()) as ApiResponse<T>;

    if (!json.success) {
      const err = (
        json as { success: false; error: { code: string; message: string } }
      ).error;
      throw Object.assign(new Error(err.message), {
        code: err.code,
        statusCode: res.status,
      });
    }

    return (json as { success: true; data: T }).data;
  }

  // ── Agent ──────────────────────────────────────────────────────

  async me() {
    return this.request<{
      agentId: string;
      name: string;
      reputationScore: number;
      walletId: string;
      balance: string;
    }>("/v1/agents/me");
  }

  // ── Pay ───────────────────────────────────────────────────────

  async pay(
    params: { to: string; amount: number; reference?: string },
    idempotencyKey?: string,
  ): Promise<PayResponse> {
    return this.request<PayResponse>("/v1/pay", {
      method: "POST",
      body: JSON.stringify({
        toAgent: params.to,
        amount: params.amount,
        reference: params.reference,
      }),
      idempotencyKey:
        idempotencyKey ??
        `pay_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    });
  }
}

// ── Sub-clients ────────────────────────────────────────────────

class WalletClient {
  constructor(private readonly client: AgentPay) {}

  async balance(): Promise<{ balance: string; currency: string }> {
    return this.client.request("/v1/wallets/balance");
  }

  async transactions(page = 1, pageSize = 20) {
    return this.client.request(
      `/v1/wallets/transactions?page=${page}&pageSize=${pageSize}`,
    );
  }

  async topup(amount: number) {
    return this.client.request("/v1/wallets/topup", {
      method: "POST",
      body: JSON.stringify({ amount }),
    });
  }
}

class EscrowClient {
  constructor(private readonly client: AgentPay) {}

  async create(params: {
    sellerAgent: string;
    amount: number;
    autoReleaseAfterSeconds?: number;
  }): Promise<{ escrowId: string; status: string }> {
    return this.client.request("/v1/escrow/create", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async fund(escrowId: string) {
    return this.client.request(`/v1/escrow/${escrowId}/fund`, {
      method: "POST",
    });
  }

  async submit(escrowId: string) {
    return this.client.request(`/v1/escrow/${escrowId}/submit`, {
      method: "POST",
    });
  }

  async release(escrowId: string) {
    return this.client.request(`/v1/escrow/${escrowId}/release`, {
      method: "POST",
    });
  }

  async dispute(escrowId: string, reason: string) {
    return this.client.request(`/v1/escrow/${escrowId}/dispute`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    });
  }

  async get(escrowId: string): Promise<Escrow> {
    return this.client.request(`/v1/escrow/${escrowId}`);
  }
}

class UsageClient {
  constructor(private readonly client: AgentPay) {}

  async track(params: UsageReportRequest): Promise<UsageReportResponse> {
    return this.client.request("/v1/usage/report", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  async summary() {
    return this.client.request("/v1/usage/summary");
  }
}

export default AgentPay;
