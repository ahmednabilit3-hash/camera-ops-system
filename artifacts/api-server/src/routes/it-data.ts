import { Router } from "express";
import { db, itDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/it-data", async (_req, res) => {
  try {
    const rows = await db.select().from(itDataTable);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch IT data" });
  }
});

router.put("/it-data/:camId", async (req, res) => {
  try {
    const { camId } = req.params;
    const { receivedBy, receiverDate, notes } = req.body;
    const existing = await db.select().from(itDataTable).where(eq(itDataTable.camId, camId));
    if (existing.length) {
      const [row] = await db.update(itDataTable)
        .set({ receivedBy: receivedBy ?? "", receiverDate: receiverDate ?? "", notes: notes ?? "" })
        .where(eq(itDataTable.camId, camId))
        .returning();
      res.json(row);
    } else {
      const [row] = await db.insert(itDataTable)
        .values({ camId, receivedBy: receivedBy ?? "", receiverDate: receiverDate ?? "", notes: notes ?? "" })
        .returning();
      res.json(row);
    }
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
