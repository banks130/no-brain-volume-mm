import { pgTable, text, serial, timestamp, integer, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const botSessionsTable = pgTable("bot_sessions", {
  id: serial("id").primaryKey(),
  package: text("package").notNull(),
  network: text("network").notNull().default("devnet"),
  tokenAddress: text("token_address"),
  totalVolume: doublePrecision("total_volume").notNull().default(0),
  tradeCount: integer("trade_count").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
  stoppedAt: timestamp("stopped_at", { withTimezone: true }),
  durationSeconds: integer("duration_seconds"),
});

export const insertBotSessionSchema = createInsertSchema(botSessionsTable).omit({
  id: true,
  startedAt: true,
});
export type InsertBotSession = z.infer<typeof insertBotSessionSchema>;
export type BotSession = typeof botSessionsTable.$inferSelect;
