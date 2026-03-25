import app from "./app";
import { logger } from "./lib/logger";
import { createBot } from "./bot";
import { startReminderJob } from "./bot/reminders";
import { db } from "@workspace/db";
import { barbersTable } from "@workspace/db/schema";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

async function seedBarbersIfNeeded() {
  const existing = await db.select().from(barbersTable);
  if (existing.length === 0) {
    await db.insert(barbersTable).values([
      { name: "Олексій", active: true },
      { name: "Дмитро", active: true },
      { name: "Максим", active: true },
    ]);
    logger.info("Seeded default barbers");
  }
}

app.listen(port, async (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }

  logger.info({ port }, "Server listening");

  await seedBarbersIfNeeded();

  const bot = createBot();
  bot.launch()
    .then(() => logger.info("Telegram bot started"))
    .catch((e) => logger.error({ err: e }, "Failed to start bot"));

  startReminderJob(bot);

  process.once("SIGINT", () => bot.stop("SIGINT"));
  process.once("SIGTERM", () => bot.stop("SIGTERM"));
});
