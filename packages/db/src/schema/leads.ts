// Example domain table: leads captured on the site and synced to Zoho CRM.
import { pgEnum, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export const leadSyncStatus = pgEnum("lead_sync_status", ["pending", "synced", "failed"]);

export const lead = pgTable("lead", {
  id: uuid("id").primaryKey().defaultRandom(),
  firstName: text("first_name"),
  lastName: text("last_name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  source: text("source").notNull().default("website"),
  zohoId: text("zoho_id"),
  syncStatus: leadSyncStatus("sync_status").notNull().default("pending"),
  syncError: text("sync_error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export type Lead = typeof lead.$inferSelect;
export type NewLead = typeof lead.$inferInsert;
