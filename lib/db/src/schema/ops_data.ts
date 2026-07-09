import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const opsDataTable = pgTable("ops_data", {
  id: serial("id").primaryKey(),
  camId: text("cam_id").notNull().unique(),
  confirmedBy: text("confirmed_by").notNull().default(""),
  confirmDate: text("confirm_date").notNull().default(""),
  confirmStatus: text("confirm_status").notNull().default("⏳ Pending"),
  faultDesc: text("fault_desc").notNull().default(""),
  faultNotes: text("fault_notes").notNull().default(""),
  returnConfirmedBy: text("return_confirmed_by").notNull().default(""),
  returnDate: text("return_date").notNull().default(""),
  returnStatus: text("return_status").notNull().default("⏳ Pending"),
  overallStatus: text("overall_status").notNull().default("📥 Received"),
});

export const insertOpsDataSchema = createInsertSchema(opsDataTable).omit({ id: true });
export type InsertOpsData = z.infer<typeof insertOpsDataSchema>;
export type OpsData = typeof opsDataTable.$inferSelect;
