import AgentPay from "../packages/sdk-js/src/index.js";
import { prisma } from "../services/api/src/db/prisma.js";

async function runE2E() {
  console.log("🧪 Starting AgentPay E2E Test...");

  // 1. Setup - we'll hit the local API
  const baseUrl = "http://localhost:3001";

  // 2. Register Agent A
  console.log("Step 1: Registering Agent A...");
  const regARes = await fetch(`${baseUrl}/v1/agents/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Agent Alpha", ownerId: "owner_1" }),
  });
  const agentA = (await regARes.json()).data;
  console.log("✅ Agent A registered:", agentA.agentId);

  // 3. Register Agent B
  console.log("Step 2: Registering Agent B...");
  const regBRes = await fetch(`${baseUrl}/v1/agents/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: "Agent Beta", ownerId: "owner_2" }),
  });
  const agentB = (await regBRes.json()).data;
  console.log("✅ Agent B registered:", agentB.agentId);

  // Initialize SDK for Agent A
  const sdkA = new AgentPay({ apiKey: agentA.apiKey, baseUrl });

  // 4. Top up Agent A
  console.log("Step 3: Topping up Agent A...");
  await sdkA.wallet.topup(100);
  const balA = await sdkA.wallet.balance();
  console.log("✅ Agent A Balance:", balA.balance);

  // 5. Direct Payment A -> B
  console.log("Step 4: Making direct payment (0.50 CREDITS)...");
  const payRes = await sdkA.pay({
    to: agentB.agentId,
    amount: 0.5,
    reference: "Test Payment",
  });
  console.log("✅ Payment completed. Tx ID:", payRes.transactionId);

  // 6. Verify Balances
  const sdkB = new AgentPay({ apiKey: agentB.apiKey, baseUrl });
  const balA2 = await sdkA.wallet.balance();
  const balB = await sdkB.wallet.balance();
  console.log(`📊 Balances: A=${balA2.balance}, B=${balB.balance}`);

  // 7. Escrow Flow
  console.log("Step 5: Opening Escrow A -> B (1.00 CREDITS)...");
  const escrow = await sdkA.escrow.create({
    sellerAgent: agentB.agentId,
    amount: 1.0,
  });
  console.log("✅ Escrow created:", escrow.escrowId);

  console.log("Step 6: Funding Escrow...");
  await sdkA.escrow.fund(escrow.escrowId);
  console.log("✅ Escrow funded.");

  console.log("Step 7: Seller (B) submitting work...");
  await sdkB.escrow.submit(escrow.escrowId);

  console.log("Step 8: Buyer (A) releasing escrow...");
  await sdkA.escrow.release(escrow.escrowId);
  console.log("✅ Escrow released.");

  // 8. Final Verify
  const balA3 = await sdkA.wallet.balance();
  const balB2 = await sdkB.wallet.balance();
  console.log(`📊 Final Balances: A=${balA3.balance}, B=${balB2.balance}`);

  if (Number(balB2.balance) === 1.5) {
    console.log("🎊 E2E TEST PASSED!");
  } else {
    console.log("❌ E2E TEST FAILED - Balance mismatch");
  }
}

runE2E()
  .catch((err) => {
    console.error("❌ E2E TEST CRASHED:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
