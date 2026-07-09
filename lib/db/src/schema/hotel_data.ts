import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const hotelDataTable = pgTable("hotel_data", {
  id: serial("id").primaryKey(),
  camId: text("cam_id").notNull(),
  deliveredBy: text("delivered_by").notNull().default(""),
  deliveryDate: text("delivery_date").notNull().default(""),
  hotelRep: text("hotel_rep").notNull().default(""),
  hotelReceivedBy: text("hotel_received_by").notNull().default(""),
  receiptDate: text("receipt_date").notNull().default(""),
  hotelStatus: text("hotel_status").notNull().default("⏳ Pending"),
  notes: text("notes").notNull().default(""),
});

export const insertHotelDataSchema = createInsertSchema(hotelDataTable).omit({ id: true });
export type InsertHotelData = z.infer<typeof insertHotelDataSchema>;
export type HotelData = typeof hotelDataTable.$inferSelect;
