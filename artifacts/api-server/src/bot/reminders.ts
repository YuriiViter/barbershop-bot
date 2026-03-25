import { Telegraf } from "telegraf";
import { db } from "@workspace/db";
import { bookingsTable, barbersTable } from "@workspace/db/schema";
import { eq, and, ne } from "drizzle-orm";
import { logger } from "../lib/logger";

const SERVICES: Record<string, string> = {
  haircut: "✂️ Стрижка",
  beard: "🧔 Борода",
  combo: "✂️🧔 Комбо",
};

// Parse "DD.MM.YYYY" + "HH:MM" into a UTC Date (Ukraine is UTC+2/+3; we use local server time)
function parseAppointmentDate(date: string, time: string): Date {
  const [day, month, year] = date.split(".").map(Number);
  const [hours, minutes] = time.split(":").map(Number);
  // Treat as UTC+2 (Kyiv standard time — safe approximation)
  const utcMs = Date.UTC(year, month - 1, day, hours - 2, minutes);
  return new Date(utcMs);
}

export function startReminderJob(bot: Telegraf): void {
  // Run every 5 minutes
  const INTERVAL_MS = 5 * 60 * 1000;

  async function checkReminders() {
    try {
      const now = Date.now();
      const in24h = now + 24 * 60 * 60 * 1000;
      const in1h = now + 60 * 60 * 1000;
      const window = 5 * 60 * 1000; // 5 min tolerance window

      const bookings = await db
        .select({
          id: bookingsTable.id,
          telegramUserId: bookingsTable.telegramUserId,
          firstName: bookingsTable.firstName,
          service: bookingsTable.service,
          appointmentDate: bookingsTable.appointmentDate,
          appointmentTime: bookingsTable.appointmentTime,
          reminder24hSent: bookingsTable.reminder24hSent,
          reminder1hSent: bookingsTable.reminder1hSent,
          barberName: barbersTable.name,
        })
        .from(bookingsTable)
        .leftJoin(barbersTable, eq(bookingsTable.barberId, barbersTable.id))
        .where(ne(bookingsTable.status, "cancelled"));

      for (const booking of bookings) {
        const apptTime = parseAppointmentDate(
          booking.appointmentDate,
          booking.appointmentTime
        ).getTime();

        // Skip past appointments
        if (apptTime < now) continue;

        const serviceLabel = SERVICES[booking.service] ?? booking.service;
        const apptDisplay = `${booking.appointmentDate} о ${booking.appointmentTime}`;
        const barberName = booking.barberName ?? "майстер";

        // 24h reminder: appointment is between 23:55 and 24:05 from now
        if (
          !booking.reminder24hSent &&
          apptTime >= in24h - window &&
          apptTime <= in24h + window
        ) {
          try {
            await bot.telegram.sendMessage(
              booking.telegramUserId,
              `🔔 Нагадування!\n\n` +
              `Завтра о ${booking.appointmentTime} у вас запис:\n` +
              `💇 Послуга: ${serviceLabel}\n` +
              `💈 Майстер: ${barberName}\n` +
              `📅 Дата: ${apptDisplay}\n\n` +
              `Чекаємо на вас! 💈`
            );
            await db
              .update(bookingsTable)
              .set({ reminder24hSent: true })
              .where(eq(bookingsTable.id, booking.id));
            logger.info({ bookingId: booking.id }, "Sent 24h reminder");
          } catch (err) {
            logger.error({ err, bookingId: booking.id }, "Failed to send 24h reminder");
          }
        }

        // 1h reminder: appointment is between 0:55 and 1:05 from now
        if (
          !booking.reminder1hSent &&
          apptTime >= in1h - window &&
          apptTime <= in1h + window
        ) {
          try {
            await bot.telegram.sendMessage(
              booking.telegramUserId,
              `⏰ Скоро запис!\n\n` +
              `Через 1 годину о ${booking.appointmentTime} вас чекає:\n` +
              `💇 Послуга: ${serviceLabel}\n` +
              `💈 Майстер: ${barberName}\n\n` +
              `Не запізніться! 🚀`
            );
            await db
              .update(bookingsTable)
              .set({ reminder1hSent: true })
              .where(eq(bookingsTable.id, booking.id));
            logger.info({ bookingId: booking.id }, "Sent 1h reminder");
          } catch (err) {
            logger.error({ err, bookingId: booking.id }, "Failed to send 1h reminder");
          }
        }
      }
    } catch (err) {
      logger.error({ err }, "Reminder job error");
    }
  }

  // Run immediately on startup, then every 5 minutes
  void checkReminders();
  setInterval(() => void checkReminders(), INTERVAL_MS);
  logger.info("Reminder job started (every 5 minutes)");
}
