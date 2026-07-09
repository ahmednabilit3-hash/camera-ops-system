import { Router } from "express";
import { db, hotelDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/hotel-data", async (_req, res) => {
  try {
    const rows = await db.select().from(hotelDataTable);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch hotel data" });
  }
});

router.post("/hotel-data", async (req, res) => {
  try {
    const { camId, deliveredBy, deliveryDate, hotelRep, hotelReceivedBy, receiptDate, hotelStatus, notes } = req.body;
    if (!camId) return res.status(400).json({ error: "camId required" });
    const [row] = await db.insert(hotelDataTable).values({
      camId,
      deliveredBy: deliveredBy || "",
      deliveryDate: deliveryDate || "",
      hotelRep: hotelRep || "",
      hotelReceivedBy: hotelReceivedBy || "",
      receiptDate: receiptDate || "",
      hotelStatus: hotelStatus || "⏳ Pending",
      notes: notes || "",
    }).returning();
    res.status(201).json(row);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/hotel-data/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { deliveredBy, deliveryDate, hotelRep, hotelReceivedBy, receiptDate, hotelStatus, notes } = req.body;
    const [row] = await db.update(hotelDataTable)
      .set({ deliveredBy, deliveryDate, hotelRep, hotelReceivedBy, receiptDate, hotelStatus, notes })
      .where(eq(hotelDataTable.id, id))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/hotel-data/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(hotelDataTable).where(eq(hotelDataTable.id, id));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
