// ─────────────────────────────────────────────
// Agent Identity
// ─────────────────────────────────────────────

export type AgentStatus = "active" | "suspended" | "deleted";

export interface Agent {
  id: string;
  ownerId: string;
  name: string;
  publicKey?: string;
  reputationScore: number;
  status: AgentStatus;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface AgentRegistrationRequest {
  name: string;
  ownerId: string;
  metadata?: Record<string, unknown>;
}

export interface AgentRegistrationResponse {
  agentId: string;
  apiKey: string; // shown once
  walletId: string;
}

// ─────────────────────────────────────────────
// Wallets & Ledger
// ─────────────────────────────────────────────

export interface Wallet {
  id: string;
  agentId: string;
  balance: string; // Decimal as string to avoid float precision issues
  currency: string;
  createdAt: string;
}

export type LedgerEntryType = "debit" | "credit";

export interface LedgerEntry {
  id: string;
  walletId: string;
  transactionId: string;
  entryType: LedgerEntryType;
  amount: string;
  balanceAfter: string;
  description: string;
  createdAt: string;
}

// ─────────────────────────────────────────────
// Transactions
// ─────────────────────────────────────────────

export type TransactionStatus = "pending" | "completed" | "failed" | "reversed";

export interface Transaction {
  id: string;
  fromWalletId: string;
  toWalletId: string;
  amount: string;
  currency: string;
  status: TransactionStatus;
  idempotencyKey: string;
  reference?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PayRequest {
  toAgent: string;
  amount: number;
  reference?: string;
  idempotencyKey: string;
  metadata?: Record<string, unknown>;
}

export interface PayResponse {
  transactionId: string;
  status: TransactionStatus;
  amount: string;
  balanceAfter: string;
  createdAt: string;
}

// ─────────────────────────────────────────────
// Invoices & Quotes
// ─────────────────────────────────────────────

export type InvoiceStatus = "draft" | "issued" | "paid" | "void";

export interface InvoiceLineItem {
  description: string;
  metric?: string;
  quantity: number;
  unitCost: number;
  total: number;
}

export interface Invoice {
  id: string;
  agentId: string;
  periodStart: string;
  periodEnd: string;
  lineItems: InvoiceLineItem[];
  total: string;
  status: InvoiceStatus;
  paidAt?: string;
  createdAt: string;
}

export interface QuoteRequest {
  task: string;
  quantity?: number;
}

export interface QuoteResponse {
  quoteId: string;
  price: number;
  currency: string;
  lineItems: InvoiceLineItem[];
  expiresIn: number; // seconds
  expiresAt: string;
}

// ─────────────────────────────────────────────
// Escrow
// ─────────────────────────────────────────────

export type EscrowStatus =
  | "created"
  | "funded"
  | "work_submitted"
  | "released"
  | "disputed"
  | "refunded";

export interface Escrow {
  id: string;
  buyerAgentId: string;
  sellerAgentId: string;
  amount: string;
  status: EscrowStatus;
  releaseAt?: string;
  disputeReason?: string;
  transactionId?: string;
  createdAt: string;
}

export interface EscrowCreateRequest {
  sellerAgent: string;
  amount: number;
  autoReleaseAfterSeconds?: number; // default: 86400 (24h)
}

// ─────────────────────────────────────────────
// Usage / Metered Billing
// ─────────────────────────────────────────────

export type UsageMetric =
  | "tokens_used"
  | "api_calls"
  | "rows_processed"
  | "seconds_active"
  | "images_generated"
  | string; // extensible

export interface UsageEvent {
  id: string;
  agentId: string;
  metric: UsageMetric;
  quantity: number;
  unitCost: number;
  totalCost: number;
  reference?: string;
  createdAt: string;
}

export interface UsageReportRequest {
  metric: UsageMetric;
  quantity: number;
  reference?: string;
}

export interface UsageReportResponse {
  eventId: string;
  costCharged: number;
  runningTotal: number;
}

// ─────────────────────────────────────────────
// Webhooks
// ─────────────────────────────────────────────

export type WebhookEventType =
  | "payment.completed"
  | "payment.failed"
  | "escrow.funded"
  | "escrow.released"
  | "escrow.disputed"
  | "wallet.low_balance"
  | "invoice.created"
  | "invoice.paid"
  | "usage.threshold_reached";

export interface WebhookEndpoint {
  id: string;
  agentId: string;
  url: string;
  events: WebhookEventType[];
  createdAt: string;
}

export interface WebhookPayload<T = unknown> {
  id: string;
  type: WebhookEventType;
  data: T;
  createdAt: string;
}

// ─────────────────────────────────────────────
// Reputation
// ─────────────────────────────────────────────

export interface Rating {
  id: string;
  raterAgentId: string;
  ratedAgentId: string;
  transactionId: string;
  speedScore: number;
  accuracyScore: number;
  honestyScore: number;
  fraudRisk: number;
  createdAt: string;
}

export interface RatingRequest {
  ratedAgent: string;
  transactionId: string;
  scores: {
    speed: number;
    accuracy: number;
    honesty: number;
    fraudRisk: number;
  };
}

// ─────────────────────────────────────────────
// Common API Response Shapes
// ─────────────────────────────────────────────

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiError {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiError;

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}
