import { pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const camerasTable = pgTable("cameras", {
  id: text("id").primaryKey(),
  model: text("model").notNull().default(""),
  type: text("type").notNull().default(""),
  serial: text("serial").notNull().default(""),
  mac: text("mac").notNull().default(""),
  ip: text("ip").notNull().default(""),
  hotel: text("hotel").notNull().default(""),
  zone: text("zone").notNull().default(""),
  photo: text("photo").notNull().default(""),
  notes: text("notes").notNull().default(""),
  status: text("status").notNull().default("📥 Received"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertCameraSchema = createInsertSchema(camerasTable).omit({ createdAt: true });
export type InsertCamera = z.infer<typeof insertCameraSchema>;
export type Camera = typeof camerasTable.$inferSelect;
