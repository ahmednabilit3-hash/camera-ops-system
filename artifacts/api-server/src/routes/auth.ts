import { Router } from "express";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router();

router.post("/auth/login", async (req, res) => {
  try {
    const { email, pass } = req.body;
    if (!email || !pass) return res.status(400).json({ error: "email and pass required" });
    const [user] = await db.select().from(usersTable).where(eq(usersTable.email, email.toLowerCase()));
    if (!user || user.pass !== pass) {
      return res.status(401).json({ error: "Invalid email or password" });
    }
    let hotelsArr: string[];
    try { hotelsArr = JSON.parse(user.hotels); } catch { hotelsArr = ["ALL"]; }
    res.json({
      email: user.email,
      name: user.name,
      role: user.role,
      color: user.color,
      hotels: hotelsArr,
    });
  } catch (e: any) {
    res.status(500).json({ error: e.message });
  }
});

export default router;
