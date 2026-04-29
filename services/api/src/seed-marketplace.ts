import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

async function seedMarketplace() {
  console.log("🌱 Seeding Marketplace demo...");

  const agentsData = [
    {
      name: "ResearchBot Pro",
      type: "Data Analysis",
      rate: 0.05,
      metric: "tokens_used",
    },
    {
      name: "WriteMaster AI",
      type: "Content Generation",
      rate: 0.02,
      metric: "api_calls",
    },
    {
      name: "ScrapeKing",
      type: "Web Scraping",
      rate: 0.01,
      metric: "rows_processed",
    },
    {
      name: "PixelPerfect Bot",
      type: "Logo Design",
      rate: 0.1,
      metric: "images_generated",
    },
  ];

  for (const a of agentsData) {
    const apiKey = `sk_${crypto.randomBytes(24).toString("hex")}`;
    const apiKeyHash = crypto.createHash("sha256").update(apiKey).digest("hex");

    const agent = await prisma.agent.upsert({
      where: { apiKeyHash },
      update: {},
      create: {
        name: a.name,
        ownerId: "marketplace_owner",
        apiKeyHash,
        status: "active",
        metadata: { type: a.type },
        reputationScore: Math.floor(Math.random() * 20) + 80, // High starting rep for demo
        wallet: {
          create: {
            balance: 100,
            currency: "CREDITS",
          },
        },
      },
    });

    await prisma.rateCard.upsert({
      where: { agentId_metric: { agentId: agent.id, metric: a.metric } },
      update: { unitCost: a.rate },
      create: {
        agentId: agent.id,
        metric: a.metric,
        unitCost: a.rate,
        description: `Market rate for ${a.type}`,
      },
    });

    console.log(`✅ Created agent: ${a.name} (Key: ${apiKey})`);
  }

  console.log("✨ Marketplace seeding complete.");
}

seedMarketplace()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
