import { PrismaClient, EscrowStatus, InvoiceStatus } from "@prisma/client";
import { Queue } from "bullmq";
import { Redis } from "ioredis";

const prisma = new PrismaClient();

// Minimal queue setup for the cron worker to enqueue webhooks
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: null,
});

const webhookQueue = new Queue("webhooks", {
  connection: redis,
});

async function enqueueWebhook(agentId: string, eventType: string, data: any) {
  await webhookQueue.add(eventType, {
    agentId,
    eventType,
    data,
    createdAt: new Date().toISOString(),
  });
}

/**
 * Escrow & Invoice Cron Worker
 */
export async function runCronTasks() {
  console.log("[cron-worker] Starting task execution...");

  // 1. Escrow Auto-Release
  const expiredEscrows = await prisma.escrow.findMany({
    where: {
      status: { in: ["funded", "work_submitted"] as EscrowStatus[] },
      releaseAt: { lte: new Date() },
    },
    include: {
      buyerAgent: { include: { wallet: true } },
      sellerAgent: { include: { wallet: true } },
    },
  });

  console.log(
    `[cron-worker] Found ${expiredEscrows.length} expired escrows for auto-release.`,
  );

  for (const escrow of expiredEscrows) {
    try {
      if (!escrow.buyerAgent.wallet || !escrow.sellerAgent.wallet) {
        console.error(`[cron-worker] Missing wallet for escrow ${escrow.id}`);
        continue;
      }

      await prisma.$transaction(async (tx) => {
        // Create ledger entries
        // Note: transactionId is nullable in LedgerEntry but usually linked to a Transaction record
        // For simplicity in auto-release, we might need a placeholder transaction or direct ledger update

        await tx.ledgerEntry.createMany({
          data: [
            {
              walletId: escrow.buyerAgent.wallet!.id,
              transactionId: escrow.transactionId || "auto_release",
              entryType: "debit",
              amount: escrow.amount,
              balanceAfter: escrow.buyerAgent.wallet!.balance.minus(
                escrow.amount,
              ),
              description: `Escrow release: ${escrow.id}`,
            },
            {
              walletId: escrow.sellerAgent.wallet!.id,
              transactionId: escrow.transactionId || "auto_release",
              entryType: "credit",
              amount: escrow.amount,
              balanceAfter: escrow.sellerAgent.wallet!.balance.plus(
                escrow.amount,
              ),
              description: `Escrow release: ${escrow.id}`,
            },
          ],
        });

        // Update balances
        await tx.wallet.update({
          where: { id: escrow.buyerAgent.wallet!.id },
          data: { balance: { decrement: escrow.amount } },
        });
        await tx.wallet.update({
          where: { id: escrow.sellerAgent.wallet!.id },
          data: { balance: { increment: escrow.amount } },
        });

        // Update escrow status
        await tx.escrow.update({
          where: { id: escrow.id },
          data: { status: "released" },
        });

        // Dispatch webhooks
        await enqueueWebhook(escrow.buyerAgentId, "escrow.released", {
          escrowId: escrow.id,
          reason: "auto_release_timeout",
        });
        await enqueueWebhook(escrow.sellerAgentId, "escrow.released", {
          escrowId: escrow.id,
          reason: "auto_release_timeout",
        });
      });
      console.log(`[cron-worker] Released escrow ${escrow.id}`);
    } catch (err) {
      console.error(
        `[cron-worker] Failed to release escrow ${escrow.id}:`,
        (err as Error).message,
      );
    }
  }

  // 2. Invoice Auto-Closing (Simplified for demo)
  // In the schema, Invoice doesn't have a dueDate yet, I should add it or use updatedAt
  const pendingInvoices = await prisma.invoice.findMany({
    where: {
      status: "issued" as InvoiceStatus,
      // periodEnd as proxy for dueDate
      periodEnd: { lte: new Date() },
    },
  });

  console.log(
    `[cron-worker] Found ${pendingInvoices.length} overdue invoices.`,
  );

  for (const invoice of pendingInvoices) {
    try {
      // Logic for marking void or overdue
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { status: "void" as InvoiceStatus }, // 'void' since we don't have 'overdue' enum
      });

      await enqueueWebhook(invoice.agentId, "invoice.voided", {
        invoiceId: invoice.id,
        total: Number(invoice.total),
      });
      console.log(
        `[cron-worker] Marked invoice ${invoice.id} as voided (overdue)`,
      );
    } catch (err) {
      console.error(
        `[cron-worker] Failed to update invoice ${invoice.id}:`,
        (err as Error).message,
      );
    }
  }

  console.log("[cron-worker] Task execution complete.");
}

// If run directly
if (process.argv[1].endsWith("cron.js")) {
  runCronTasks().then(() => process.exit(0));
}
