import { Router } from "express";
import { db, opsDataTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/ops-data", async (_req, res) => {
  try {
    const rows = await db.select().from(opsDataTable);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch ops data" });
  }
});

router.put("/ops-data/:camId", async (req, res) => {
  try {
    const { camId } = req.params;
    const fields = req.body;
    const existing = await db.select().from(opsDataTable).where(eq(opsDataTable.camId, camId));
    if (existing.length) {
      const [row] = await db.update(opsDataTable)
        .set({
          confirmedBy: fields.confirmedBy ?? existing[0].confirmedBy,
          confirmDate: fields.confirmDate ?? existing[0].confirmDate,
          confirmStatus: fields.confirmStatus ?? existing[0].confirmStatus,
          faultDesc: fields.faultDesc ?? existing[0].faultDesc,
          faultNotes: fields.faultNotes ?? existing[0].faultNotes,
          returnConfirmedBy: fields.returnConfirmedBy ?? existing[0].returnConfirmedBy,
          returnDate: fields.returnDate ?? existing[0].returnDate,
          returnStatus: fields.returnStatus ?? existing[0].returnStatus,
          overallStatus: fields.overallStatus ?? existing[0].overallStatus,
        })
        .where(eq(opsDataTable.camId, camId))
        .returning();
      res.json(row);
    } else {
      const [row] = await db.insert(opsDataTable)
        .values({ camId, ...fields })
        .returning();
      res.json(row);
    }
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
