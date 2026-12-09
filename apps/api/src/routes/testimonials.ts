import { and, desc, eq, testimonial } from "@repo/db";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { syncAuthorToZoho } from "../lib/crm-sync";
import { requireUser } from "../middleware";
import type { AppEnv } from "../types";

/** Fields safe to show publicly (no email, no moderation/CRM data). */
export const publicColumns = {
  id: testimonial.id,
  authorName: testimonial.authorName,
  authorRole: testimonial.authorRole,
  company: testimonial.company,
  avatarUrl: testimonial.avatarUrl,
  message: testimonial.message,
  rating: testimonial.rating,
  featured: testimonial.featured,
  createdAt: testimonial.createdAt,
};

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

const submitInput = z.object({
  authorName: z.string().trim().min(1).max(100),
  authorEmail: z.email().max(200),
  authorRole: optionalText(100),
  company: optionalText(150),
  avatarUrl: z
    .url({ protocol: /^https$/ })
    .max(500)
    .optional()
    .or(z.literal("").transform(() => undefined)),
  message: z.string().trim().min(10).max(1000),
  rating: z.coerce.number().int().min(1).max(5),
  /** Honeypot: real users never fill this hidden field. */
  website: z.string().optional(),
});

export const testimonialRoutes = new Hono<AppEnv>()
  // Public wall: approved only, featured first, newest first.
  .get("/", async (c) => {
    const limit = z.coerce.number().int().min(1).max(100).catch(24).parse(c.req.query("limit"));
    const featuredOnly = c.req.query("featured") === "true";
    const rows = await c
      .get("db")
      .select(publicColumns)
      .from(testimonial)
      .where(
        featuredOnly
          ? and(eq(testimonial.status, "approved"), eq(testimonial.featured, true))
          : eq(testimonial.status, "approved"),
      )
      .orderBy(desc(testimonial.featured), desc(testimonial.createdAt))
      .limit(limit);
    c.header("Cache-Control", "public, max-age=60");
    return c.json({ testimonials: rows });
  })

  // Submit (public, or signed in — then linked to the user and email comes from the session).
  .post("/", async (c) => {
    const user = c.get("user");
    const body = (await c.req.json().catch(() => null)) as Record<string, unknown> | null;
    const parsed = submitInput.safeParse(
      user ? { authorName: user.name, ...body, authorEmail: user.email } : body,
    );
    if (!parsed.success) return c.json({ error: z.flattenError(parsed.error) }, 400);

    const { website, ...data } = parsed.data;
    // Pretend success to bots that filled the honeypot.
    if (website) return c.json({ id: crypto.randomUUID(), status: "pending" }, 201);

    const db = c.get("db");
    const [row] = await db
      .insert(testimonial)
      .values({ ...data, userId: user?.id ?? null })
      .returning();
    if (!row) throw new HTTPException(500, { message: "Insert failed" });

    c.executionCtx.waitUntil(syncAuthorToZoho(c.env, db, row));
    return c.json({ id: row.id, status: row.status }, 201);
  })

  // Signed-in user's own testimonials (any status).
  .get("/mine", requireUser, async (c) => {
    const rows = await c
      .get("db")
      .select({ ...publicColumns, status: testimonial.status, reviewedAt: testimonial.reviewedAt })
      .from(testimonial)
      .where(eq(testimonial.userId, c.get("user")!.id))
      .orderBy(desc(testimonial.createdAt));
    return c.json({ testimonials: rows });
  })

  // Users can withdraw their own testimonial.
  .delete("/mine/:id", requireUser, async (c) => {
    const id = z.uuid().safeParse(c.req.param("id"));
    if (!id.success) throw new HTTPException(404, { message: "Not found" });
    const deleted = await c
      .get("db")
      .delete(testimonial)
      .where(and(eq(testimonial.id, id.data), eq(testimonial.userId, c.get("user")!.id)))
      .returning({ id: testimonial.id });
    if (deleted.length === 0) throw new HTTPException(404, { message: "Not found" });
    return c.body(null, 204);
  });
