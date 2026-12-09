import { eq, testimonial, type Database, type Testimonial } from "@repo/db";
import { ZohoClient } from "@repo/zoho";
import type { Bindings } from "../env";

/**
 * Upserts the testimonial author into Zoho CRM as a Lead (matched on email)
 * and records the outcome on the testimonial row. Never throws.
 */
export async function syncAuthorToZoho(env: Bindings, db: Database, row: Testimonial) {
  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, ZOHO_DC } = env;
  const where = eq(testimonial.id, row.id);

  if (!ZOHO_CLIENT_ID || !ZOHO_CLIENT_SECRET || !ZOHO_REFRESH_TOKEN) {
    await db.update(testimonial).set({ crmSyncStatus: "skipped" }).where(where);
    return;
  }

  const zoho = new ZohoClient({
    clientId: ZOHO_CLIENT_ID,
    clientSecret: ZOHO_CLIENT_SECRET,
    refreshToken: ZOHO_REFRESH_TOKEN,
    dc: ZOHO_DC,
  });

  const [first, ...rest] = row.authorName.trim().split(/\s+/);
  try {
    const zohoId = await zoho.upsertLead({
      First_Name: rest.length ? first : undefined,
      Last_Name: rest.length ? rest.join(" ") : (first ?? row.authorName),
      Email: row.authorEmail,
      Company: row.company ?? undefined,
      Designation: row.authorRole ?? undefined,
      Lead_Source: "Testimonial",
      Description: `Rating ${row.rating}/5: ${row.message}`.slice(0, 2000),
    });
    await db
      .update(testimonial)
      .set({ zohoId, crmSyncStatus: "synced", crmSyncError: null })
      .where(where);
  } catch (err) {
    await db
      .update(testimonial)
      .set({ crmSyncStatus: "failed", crmSyncError: String(err).slice(0, 500) })
      .where(where);
  }
}
