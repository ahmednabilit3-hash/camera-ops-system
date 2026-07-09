import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const cairoDataTable = pgTable("cairo_data", {
  id: serial("id").primaryKey(),
  camId: text("cam_id").notNull(),
  branchConfirmedBy: text("branch_confirmed_by").notNull().default(""),
  confirmDate: text("confirm_date").notNull().default(""),
  branchStatus: text("branch_status").notNull().default("⏳ Pending"),
  technician: text("technician").notNull().default(""),
  repairNotes: text("repair_notes").notNull().default(""),
  returnDate: text("return_date").notNull().default(""),
  cost: text("cost").notNull().default(""),
});

export const insertCairoDataSchema = createInsertSchema(cairoDataTable).omit({ id: true });
export type InsertCairoData = z.infer<typeof insertCairoDataSchema>;
export type CairoData = typeof cairoDataTable.$inferSelect;
