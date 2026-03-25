import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { barbersTable, insertBarberSchema } from "@workspace/db/schema";
import { eq } from "drizzle-orm";

const router: IRouter = Router();

router.get("/", async (_req, res) => {
  const barbers = await db.select().from(barbersTable);
  res.json(barbers);
});

router.post("/", async (req, res) => {
  const parsed = insertBarberSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues });
    return;
  }
  const [barber] = await db.insert(barbersTable).values(parsed.data).returning();
  res.status(201).json(barber);
});

router.patch("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  const [updated] = await db
    .update(barbersTable)
    .set(req.body)
    .where(eq(barbersTable.id, id))
    .returning();
  if (!updated) { res.status(404).json({ error: "Not found" }); return; }
  res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
  await db.update(barbersTable).set({ active: false }).where(eq(barbersTable.id, id));
  res.status(204).send();
});

export default router;
