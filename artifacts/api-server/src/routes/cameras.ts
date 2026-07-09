import { Router } from "express";
import { db, camerasTable, itDataTable, opsDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/cameras", async (req, res) => {
  try {
    const rows = await db.select().from(camerasTable).orderBy(camerasTable.createdAt);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch cameras" });
  }
});

router.post("/cameras", async (req, res) => {
  try {
    const { id, model, type, serial, mac, ip, hotel, zone, photo, notes, status } = req.body;
    if (!id) return res.status(400).json({ error: "id required" });

    const [cam] = await db.insert(camerasTable).values({
      id, model: model || "", type: type || "", serial: serial || "",
      mac: mac || "", ip: ip || "", hotel: hotel || "", zone: zone || "",
      photo: photo || "", notes: notes || "", status: status || "📥 Received",
    }).returning();

    await db.insert(itDataTable).values({ camId: id }).onConflictDoNothing();
    await db.insert(opsDataTable).values({ camId: id, overallStatus: status || "📥 Received" }).onConflictDoNothing();

    res.status(201).json(cam);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/cameras/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { model, type, serial, mac, ip, hotel, zone, photo, notes, status } = req.body;
    const [cam] = await db.update(camerasTable)
      .set({ model, type, serial, mac, ip, hotel, zone, photo, notes, status })
      .where(eq(camerasTable.id, id))
      .returning();
    if (!cam) return res.status(404).json({ error: "Camera not found" });
    res.json(cam);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/cameras/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await db.delete(itDataTable).where(eq(itDataTable.camId, id));
    await db.delete(opsDataTable).where(eq(opsDataTable.camId, id));
    const { cairoDataTable } = await import("@workspace/db");
    const { hotelDataTable } = await import("@workspace/db");
    await db.delete(cairoDataTable).where(eq(cairoDataTable.camId, id));
    await db.delete(hotelDataTable).where(eq(hotelDataTable.camId, id));
    await db.delete(camerasTable).where(eq(camerasTable.id, id));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
