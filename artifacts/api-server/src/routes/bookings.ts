import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { bookingsTable, barbersTable } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (_req, res) => {
  const bookings = await db
    .select({
      id: bookingsTable.id,
      telegramUserId: bookingsTable.telegramUserId,
      telegramUsername: bookingsTable.telegramUsername,
      firstName: bookingsTable.firstName,
      service: bookingsTable.service,
      appointmentDate: bookingsTable.appointmentDate,
      appointmentTime: bookingsTable.appointmentTime,
      status: bookingsTable.status,
      createdAt: bookingsTable.createdAt,
      barberId: bookingsTable.barberId,
      barberName: barbersTable.name,
    })
    .from(bookingsTable)
    .leftJoin(barbersTable, eq(bookingsTable.barberId, barbersTable.id))
    .orderBy(bookingsTable.appointmentDate, bookingsTable.appointmentTime);
  res.json(bookings);
});

router.patch("/:id/status", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const { status } = req.body;
  if (!["pending", "confirmed", "cancelled"].includes(status)) {
    res.status(400).json({ error: "Invalid status" });
    return;
  }
  const [updated] = await db
    .update(bookingsTable)
    .set({ status })
    .where(eq(bookingsTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(updated);
});

export default router;
