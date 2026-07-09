import { pgTable, text } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  email: text("email").primaryKey(),
  pass: text("pass").notNull(),
  role: text("role").notNull().default("Viewer"),
  name: text("name").notNull().default(""),
  color: text("color").notNull().default("#64748b"),
  hotels: text("hotels").notNull().default('["ALL"]'),
});

export const insertUserSchema = createInsertSchema(usersTable);
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
