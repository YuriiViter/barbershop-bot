import { Telegraf, Markup, session } from "telegraf";
import type { Context, SessionFlavor } from "telegraf";
import { db } from "@workspace/db";
import { barbersTable, bookingsTable } from "@workspace/db/schema";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";

interface SessionData {
  step?: string;
  service?: string;
  barberId?: number;
  barberName?: string;
  date?: string;
}

type BotContext = Context & SessionFlavor<SessionData>;

const SERVICES: Record<string, { label: string; price: string; duration: string }> = {
  haircut: { label: "✂️ Стрижка", price: "300 грн", duration: "45 хв" },
  beard: { label: "🧔 Борода", price: "200 грн", duration: "30 хв" },
  combo: { label: "✂️🧔 Комбо", price: "450 грн", duration: "70 хв" },
};

const TIME_SLOTS = [
  "09:00", "10:00", "11:00", "12:00",
  "13:00", "14:00", "15:00", "16:00",
  "17:00", "18:00", "19:00",
];

function getNextDays(count: number): string[] {
  const days: string[] = [];
  for (let i = 1; i <= count; i++) {
    const d = new Date();
    d.setDate(d.getDate() + i);
    const formatted = d.toLocaleDateString("uk-UA", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
    });
    days.push(formatted);
  }
  return days;
}

function parseDateLabel(label: string): string {
  const clean = label.replace(/,/g, "").trim();
  const parts = clean.split(/\s+/);
  const day = parts[1];
  const month = parts[2];
  const year = new Date().getFullYear();
  return `${day}.${month}.${year}`;
}

export function createBot(): Telegraf<BotContext> {
  const token = process.env.BOT_TOKEN;
  if (!token) {
    throw new Error("BOT_TOKEN environment variable is required");
  }

  const bot = new Telegraf<BotContext>(token);

  bot.use(session({ defaultSession: (): SessionData => ({}) }));

  bot.start(async (ctx) => {
    const firstName = ctx.from?.first_name ?? "Гість";
    ctx.session = {};
    await ctx.reply(
      `Привіт, ${firstName}! 👋\n\nЛаскаво просимо до нашого барбершопу.\nОберіть послугу:`,
      Markup.inlineKeyboard([
        [Markup.button.callback("✂️ Стрижка — 300 грн, 45 хв", "service_haircut")],
        [Markup.button.callback("🧔 Борода — 200 грн, 30 хв", "service_beard")],
        [Markup.button.callback("✂️🧔 Комбо — 450 грн, 70 хв", "service_combo")],
      ])
    );
  });

  bot.action(/^service_(.+)$/, async (ctx) => {
    const serviceKey = ctx.match[1];
    const service = SERVICES[serviceKey];
    if (!service) return;

    ctx.session.service = serviceKey;
    ctx.session.step = "choose_barber";

    const barbers = await db.select().from(barbersTable).where(eq(barbersTable.active, true));
    if (barbers.length === 0) {
      await ctx.editMessageText("На жаль, зараз немає доступних майстрів. Спробуйте пізніше.");
      return;
    }

    const buttons = barbers.map((b) => [Markup.button.callback(`💈 ${b.name}`, `barber_${b.id}`)]);
    await ctx.editMessageText(
      `Ви обрали: ${service.label} — ${service.price}, ${service.duration}\n\nОберіть майстра:`,
      Markup.inlineKeyboard(buttons)
    );
    await ctx.answerCbQuery();
  });

  bot.action(/^barber_(\d+)$/, async (ctx) => {
    const barberId = parseInt(ctx.match[1]);
    const [barber] = await db.select().from(barbersTable).where(eq(barbersTable.id, barberId));
    if (!barber) return;

    ctx.session.barberId = barberId;
    ctx.session.barberName = barber.name;
    ctx.session.step = "choose_date";

    const days = getNextDays(7);
    const buttons = days.map((d) => [Markup.button.callback(d, `date_${d}`)]);
    buttons.push([Markup.button.callback("⬅️ Назад", "back_to_services")]);

    await ctx.editMessageText(
      `Майстер: 💈 ${barber.name}\n\nОберіть дату:`,
      Markup.inlineKeyboard(buttons)
    );
    await ctx.answerCbQuery();
  });

  bot.action(/^date_(.+)$/, async (ctx) => {
    const dateLabel = ctx.match[1];
    ctx.session.date = dateLabel;
    ctx.session.step = "choose_time";

    const dateStr = parseDateLabel(dateLabel);
    const barberId = ctx.session.barberId!;

    const existingBookings = await db
      .select()
      .from(bookingsTable)
      .where(
        and(
          eq(bookingsTable.barberId, barberId),
          eq(bookingsTable.appointmentDate, dateStr),
          eq(bookingsTable.status, "pending")
        )
      );

    const takenTimes = new Set(existingBookings.map((b) => b.appointmentTime));
    const available = TIME_SLOTS.filter((t) => !takenTimes.has(t));

    if (available.length === 0) {
      await ctx.editMessageText(
        `На ${dateLabel} всі місця зайняті. Оберіть іншу дату:`,
        Markup.inlineKeyboard(
          getNextDays(7).map((d) => [Markup.button.callback(d, `date_${d}`)])
        )
      );
      await ctx.answerCbQuery();
      return;
    }

    const buttons: ReturnType<typeof Markup.button.callback>[][] = [];
    for (let i = 0; i < available.length; i += 3) {
      buttons.push(
        available.slice(i, i + 3).map((t) => Markup.button.callback(t, `time_${t}`))
      );
    }
    buttons.push([Markup.button.callback("⬅️ Назад", `barber_${barberId}`)]);

    await ctx.editMessageText(
      `Дата: ${dateLabel}\n\nОберіть час:`,
      Markup.inlineKeyboard(buttons)
    );
    await ctx.answerCbQuery();
  });

  bot.action(/^time_(.+)$/, async (ctx) => {
    const time = ctx.match[1];
    const { service, barberId, barberName, date } = ctx.session;

    if (!service || !barberId || !barberName || !date) {
      await ctx.answerCbQuery("Сесія застаріла. Натисніть /start");
      return;
    }

    const svc = SERVICES[service];
    const dateStr = parseDateLabel(date);

    const telegramUserId = String(ctx.from?.id ?? "unknown");
    const telegramUsername = ctx.from?.username ?? null;
    const firstName = ctx.from?.first_name ?? "Гість";

    await db.insert(bookingsTable).values({
      telegramUserId,
      telegramUsername,
      firstName,
      service,
      barberId,
      appointmentDate: dateStr,
      appointmentTime: time,
      status: "pending",
    });

    ctx.session = {};

    await ctx.editMessageText(
      `✅ Запис підтверджено!\n\n` +
      `👤 Клієнт: ${firstName}\n` +
      `💇 Послуга: ${svc.label} — ${svc.price}\n` +
      `💈 Майстер: ${barberName}\n` +
      `📅 Дата: ${date}\n` +
      `🕐 Час: ${time}\n\n` +
      `Ми чекаємо на вас! Для нового запису натисніть /start`,
      Markup.inlineKeyboard([
        [Markup.button.callback("📋 Мої записи", "my_bookings")],
      ])
    );
    await ctx.answerCbQuery("Запис збережено! ✅");
  });

  bot.action("my_bookings", async (ctx) => {
    const telegramUserId = String(ctx.from?.id ?? "unknown");
    const bookings = await db
      .select({
        id: bookingsTable.id,
        service: bookingsTable.service,
        appointmentDate: bookingsTable.appointmentDate,
        appointmentTime: bookingsTable.appointmentTime,
        barberName: barbersTable.name,
        status: bookingsTable.status,
      })
      .from(bookingsTable)
      .leftJoin(barbersTable, eq(bookingsTable.barberId, barbersTable.id))
      .where(eq(bookingsTable.telegramUserId, telegramUserId));

    if (bookings.length === 0) {
      await ctx.editMessageText("У вас немає активних записів.\n\nНатисніть /start щоб записатись.");
      await ctx.answerCbQuery();
      return;
    }

    const lines = bookings.map((b) => {
      const svc = SERVICES[b.service];
      const statusEmoji = b.status === "confirmed" ? "✅" : b.status === "cancelled" ? "❌" : "⏳";
      return `${statusEmoji} ${svc?.label ?? b.service}\n   💈 ${b.barberName}\n   📅 ${b.appointmentDate} о ${b.appointmentTime}`;
    });

    await ctx.editMessageText(
      `📋 Ваші записи:\n\n${lines.join("\n\n")}\n\nДля нового запису натисніть /start`
    );
    await ctx.answerCbQuery();
  });

  bot.action("back_to_services", async (ctx) => {
    ctx.session = {};
    await ctx.editMessageText(
      "Оберіть послугу:",
      Markup.inlineKeyboard([
        [Markup.button.callback("✂️ Стрижка — 300 грн, 45 хв", "service_haircut")],
        [Markup.button.callback("🧔 Борода — 200 грн, 30 хв", "service_beard")],
        [Markup.button.callback("✂️🧔 Комбо — 450 грн, 70 хв", "service_combo")],
      ])
    );
    await ctx.answerCbQuery();
  });

  bot.command("mybookings", async (ctx) => {
    const telegramUserId = String(ctx.from?.id ?? "unknown");
    const bookings = await db
      .select({
        service: bookingsTable.service,
        appointmentDate: bookingsTable.appointmentDate,
        appointmentTime: bookingsTable.appointmentTime,
        barberName: barbersTable.name,
        status: bookingsTable.status,
      })
      .from(bookingsTable)
      .leftJoin(barbersTable, eq(bookingsTable.barberId, barbersTable.id))
      .where(eq(bookingsTable.telegramUserId, telegramUserId));

    if (bookings.length === 0) {
      await ctx.reply("У вас немає записів. Натисніть /start щоб записатись.");
      return;
    }

    const lines = bookings.map((b) => {
      const svc = SERVICES[b.service];
      const statusEmoji = b.status === "confirmed" ? "✅" : b.status === "cancelled" ? "❌" : "⏳";
      return `${statusEmoji} ${svc?.label ?? b.service} — 💈 ${b.barberName} — 📅 ${b.appointmentDate} о ${b.appointmentTime}`;
    });

    await ctx.reply(`📋 Ваші записи:\n\n${lines.join("\n")}`);
  });

  bot.catch((err, ctx) => {
    logger.error({ err, updateType: ctx.updateType }, "Bot error");
  });

  return bot;
}
