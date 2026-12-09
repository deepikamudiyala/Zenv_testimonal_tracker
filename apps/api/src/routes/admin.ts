import { avg, count, desc, eq, sql, testimonial } from "@repo/db";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { syncAuthorToZoho } from "../lib/crm-sync";
import { requireAdmin } from "../middleware";
import type { AppEnv } from "../types";

const statusEnum = z.enum(["pending", "approved", "rejected"]);

const updateInput = z
  .object({ status: statusEnum.optional(), featured: z.boolean().optional() })
  .refine((v) => v.status !== undefined || v.featured !== undefined, "Nothing to update");

export const adminRoutes = new Hono<AppEnv>()
  .use(requireAdmin)

  .get("/stats", async (c) => {
    const db = c.get("db");
    const byStatus = await db
      .select({ status: testimonial.status, count: count() })
      .from(testimonial)
      .groupBy(testimonial.status);
    const [approved] = await db
      .select({
        avgRating: avg(testimonial.rating),
        featured: sql<number>`count(*) filter (where ${testimonial.featured})`.mapWith(Number),
      })
      .from(testimonial)
      .where(eq(testimonial.status, "approved"));
    const counts = { pending: 0, approved: 0, rejected: 0 };
    for (const r of byStatus) counts[r.status] = r.count;
    return c.json({
      counts,
      total: counts.pending + counts.approved + counts.rejected,
      averageRating: approved?.avgRating ? Number(Number(approved.avgRating).toFixed(2)) : null,
      featured: approved?.featured ?? 0,
    });
  })

  .get("/testimonials", async (c) => {
    const status = statusEnum.optional().catch(undefined).parse(c.req.query("status"));
    const rows = await c
      .get("db")
      .select()
      .from(testimonial)
      .where(status ? eq(testimonial.status, status) : undefined)
      .orderBy(desc(testimonial.createdAt))
      .limit(200);
    return c.json({ testimonials: rows });
  })

  .patch("/testimonials/:id", async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    if (!id.success) throw new HTTPException(404, { message: "Not found" });
    const parsed = updateInput.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ error: z.flattenError(parsed.error) }, 400);

    const { status, featured } = parsed.data;
    const [row] = await c
      .get("db")
      .update(testimonial)
      .set({
        ...(status && { status, reviewedBy: c.get("user")!.id, reviewedAt: new Date() }),
        // Only approved testimonials can stay featured.
        ...(featured !== undefined && { featured }),
        ...(status && status !== "approved" && { featured: false }),
      })
      .where(eq(testimonial.id, id.data))
      .returning();
    if (!row) throw new HTTPException(404, { message: "Not found" });
    return c.json({ testimonial: row });
  })

  .post("/testimonials/:id/resync", async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    if (!id.success) throw new HTTPException(404, { message: "Not found" });
    const db = c.get("db");
    const [row] = await db.select().from(testimonial).where(eq(testimonial.id, id.data));
    if (!row) throw new HTTPException(404, { message: "Not found" });
    await syncAuthorToZoho(c.env, db, row);
    const [updated] = await db.select().from(testimonial).where(eq(testimonial.id, id.data));
    return c.json({ testimonial: updated });
  })

  .delete("/testimonials/:id", async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    if (!id.success) throw new HTTPException(404, { message: "Not found" });
    const deleted = await c
      .get("db")
      .delete(testimonial)
      .where(eq(testimonial.id, id.data))
      .returning({ id: testimonial.id });
    if (deleted.length === 0) throw new HTTPException(404, { message: "Not found" });
    return c.body(null, 204);
  });
