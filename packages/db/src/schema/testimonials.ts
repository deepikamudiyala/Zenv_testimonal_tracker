import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  pgEnum,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";

export const testimonialStatus = pgEnum("testimonial_status", ["pending", "approved", "rejected"]);
export const crmSyncStatus = pgEnum("crm_sync_status", ["pending", "synced", "failed", "skipped"]);

export const testimonial = pgTable(
  "testimonial",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    /** Set when submitted by a signed-in user (Next.js app); null for public submissions. */
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),

    authorName: text("author_name").notNull(),
    /** Private: never returned by public endpoints. */
    authorEmail: text("author_email").notNull(),
    authorRole: text("author_role"),
    company: text("company"),
    avatarUrl: text("avatar_url"),
    message: text("message").notNull(),
    rating: smallint("rating").notNull(),

    status: testimonialStatus("status").notNull().default("pending"),
    featured: boolean("featured").notNull().default(false),
    reviewedBy: text("reviewed_by").references(() => user.id, { onDelete: "set null" }),
    reviewedAt: timestamp("reviewed_at"),

    // Zoho CRM sync of the author as a lead
    zohoId: text("zoho_id"),
    crmSyncStatus: crmSyncStatus("crm_sync_status").notNull().default("pending"),
    crmSyncError: text("crm_sync_error"),

    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at")
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (t) => [
    check("testimonial_rating_range", sql`${t.rating} between 1 and 5`),
    index("testimonial_status_created_idx").on(t.status, t.createdAt),
    index("testimonial_user_id_idx").on(t.userId),
  ],
);

export type Testimonial = typeof testimonial.$inferSelect;
export type NewTestimonial = typeof testimonial.$inferInsert;
