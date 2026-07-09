import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.get("/users", async (_req, res) => {
  try {
    const rows = await db.select().from(usersTable);
    res.json(rows.map(u => ({ ...u, pass: undefined })));
  } catch (e) {
    res.status(500).json({ error: "Failed to fetch users" });
  }
});

router.post("/users", async (req, res) => {
  try {
    const { email, pass, role, name, color, hotels } = req.body;
    if (!email || !pass) return res.status(400).json({ error: "email and pass required" });
    const hotelsJson = Array.isArray(hotels) ? JSON.stringify(hotels) : (hotels || '["ALL"]');
    const [row] = await db.insert(usersTable).values({
      email: email.toLowerCase(),
      pass,
      role: role || "Viewer",
      name: name || email.split("@")[0],
      color: color || "#64748b",
      hotels: hotelsJson,
    }).returning();
    res.status(201).json({ ...row, pass: undefined });
  } catch (e: any) {
    if (e.message?.includes("unique") || e.code === "23505") {
      return res.status(409).json({ error: "User already exists" });
    }
    res.status(500).json({ error: e.message });
  }
});

router.put("/users/:email", async (req, res) => {
  try {
    const { email } = req.params;
    const { pass, role, name, color, hotels, newEmail } = req.body;
    const updates: Record<string, string> = {};
    if (pass !== undefined) updates.pass = pass;
    if (role !== undefined) updates.role = role;
    if (name !== undefined) updates.name = name;
    if (color !== undefined) updates.color = color;
    if (hotels !== undefined) updates.hotels = Array.isArray(hotels) ? JSON.stringify(hotels) : hotels;
    if (newEmail !== undefined) updates.email = newEmail.toLowerCase();

    const [row] = await db.update(usersTable)
      .set(updates)
      .where(eq(usersTable.email, email.toLowerCase()))
      .returning();
    if (!row) return res.status(404).json({ error: "User not found" });
    res.json({ ...row, pass: undefined });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

router.delete("/users/:email", async (req, res) => {
  try {
    const { email } = req.params;
    await db.delete(usersTable).where(eq(usersTable.email, email.toLowerCase()));
    res.json({ ok: true });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
