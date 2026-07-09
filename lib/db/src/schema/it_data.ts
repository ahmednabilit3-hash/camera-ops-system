import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const itDataTable = pgTable("it_data", {
  id: serial("id").primaryKey(),
  camId: text("cam_id").notNull().unique(),
  receivedBy: text("received_by").notNull().default(""),
  receiverDate: text("receiver_date").notNull().default(""),
  notes: text("notes").notNull().default(""),
});

export const insertItDataSchema = createInsertSchema(itDataTable).omit({ id: true });
export type InsertItData = z.infer<typeof insertItDataSchema>;
export type ItData = typeof itDataTable.$inferSelect;
