import { Router } from "express";
import { db, cairoDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/cairo-data", async (_req, res) => {
  try {
    const rows = await db.select().from(cairoDataTable);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch cairo data" });
  }
});

router.post("/cairo-data", async (req, res) => {
  try {
    const { camId, branchConfirmedBy, confirmDate, branchStatus, technician, repairNotes, returnDate, cost } = req.body;
    if (!camId) return res.status(400).json({ error: "camId required" });
    const [row] = await db.insert(cairoDataTable).values({
      camId,
      branchConfirmedBy: branchConfirmedBy || "",
      confirmDate: confirmDate || "",
      branchStatus: branchStatus || "⏳ Pending",
      technician: technician || "",
      repairNotes: repairNotes || "",
      returnDate: returnDate || "",
      cost: cost || "",
    }).returning();
    res.status(201).json(row);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.put("/cairo-data/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { branchConfirmedBy, confirmDate, branchStatus, technician, repairNotes, returnDate, cost } = req.body;
    const [row] = await db.update(cairoDataTable)
      .set({ branchConfirmedBy, confirmDate, branchStatus, technician, repairNotes, returnDate, cost })
      .where(eq(cairoDataTable.id, id))
      .returning();
    if (!row) return res.status(404).json({ error: "Not found" });
    res.json(row);
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/cairo-data/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(cairoDataTable).where(eq(cairoDataTable.id, id));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
