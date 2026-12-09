import { createAuth, type Session } from "@repo/auth/server";
import { createDb, desc, eq, lead, type Database } from "@repo/db";
import { ZohoClient } from "@repo/zoho";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { z } from "zod";
import type { Bindings } from "./env";

type Variables = {
  db: Database;
  auth: ReturnType<typeof createAuth>;
  user: Session["user"] | null;
  session: Session["session"] | null;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };

const app = new Hono<AppEnv>();

app.use(logger());

app.use("*", async (c, next) => {
  const origins = c.env.TRUSTED_ORIGINS?.split(",").map((o) => o.trim()) ?? [];
  return cors({
    origin: origins,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })(c, next);
});

// Per-request db + auth (Workers have no long-lived process).
app.use("*", async (c, next) => {
  const auth = createAuth(c.env);
  c.set("db", createDb(c.env.DATABASE_URL));
  c.set("auth", auth);
  const result = await auth.api.getSession({ headers: c.req.raw.headers });
  c.set("user", result?.user ?? null);
  c.set("session", result?.session ?? null);
  await next();
});

app.get("/health", (c) => c.json({ ok: true, time: new Date().toISOString() }));

// better-auth handles /api/auth/* (sign-up, sign-in, sign-out, get-session, OAuth callbacks…)
app.on(["GET", "POST"], "/api/auth/*", (c) => c.get("auth").handler(c.req.raw));

app.get("/api/me", (c) => {
  const user = c.get("user");
  if (!user) throw new HTTPException(401, { message: "Unauthorized" });
  return c.json({ user });
});

const leadInput = z.object({
  firstName: z.string().trim().max(100).optional(),
  lastName: z.string().trim().min(1).max(100),
  email: z.email(),
  company: z.string().trim().max(200).optional(),
});

// Public: capture a lead (e.g. from the Astro site) and push it to Zoho CRM.
app.post("/api/leads", async (c) => {
  const parsed = leadInput.safeParse(await c.req.json().catch(() => null));
  if (!parsed.success) return c.json({ error: z.treeifyError(parsed.error) }, 400);

  const db = c.get("db");
  const [row] = await db.insert(lead).values(parsed.data).returning();
  if (!row) throw new HTTPException(500, { message: "Insert failed" });

  const { ZOHO_CLIENT_ID, ZOHO_CLIENT_SECRET, ZOHO_REFRESH_TOKEN, ZOHO_DC } = c.env;
  if (ZOHO_CLIENT_ID && ZOHO_CLIENT_SECRET && ZOHO_REFRESH_TOKEN) {
    const zoho = new ZohoClient({
      clientId: ZOHO_CLIENT_ID,
      clientSecret: ZOHO_CLIENT_SECRET,
      refreshToken: ZOHO_REFRESH_TOKEN,
      dc: ZOHO_DC,
    });
    // Sync after responding so the visitor isn't kept waiting on Zoho.
    c.executionCtx.waitUntil(
      zoho
        .upsertLead({
          First_Name: row.firstName ?? undefined,
          Last_Name: row.lastName,
          Email: row.email,
          Company: row.company ?? undefined,
          Lead_Source: "Website",
        })
        .then((zohoId) => db.update(lead).set({ zohoId, syncStatus: "synced" }).where(eqId(row.id)))
        .catch((err: unknown) =>
          db
            .update(lead)
            .set({ syncStatus: "failed", syncError: String(err) })
            .where(eqId(row.id)),
        ),
    );
  }

  return c.json({ id: row.id }, 201);
});

// Admin only: list leads.
app.get("/api/admin/leads", async (c) => {
  const user = c.get("user");
  if (!user) throw new HTTPException(401, { message: "Unauthorized" });
  if (user.role !== "admin") throw new HTTPException(403, { message: "Forbidden" });
  const rows = await c.get("db").select().from(lead).orderBy(desc(lead.createdAt)).limit(100);
  return c.json({ leads: rows });
});

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Internal Server Error" }, 500);
});

function eqId(id: string) {
  return eq(lead.id, id);
}

export default app;
export type AppType = typeof app;
