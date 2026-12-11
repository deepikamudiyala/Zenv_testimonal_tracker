import { Hono } from "hono";
import { cors } from "hono/cors";
import { createMiddleware } from "hono/factory";
import { Pool } from "@neondatabase/serverless";
import { createAuth, trustedOrigins } from "./lib/auth";

type Bindings = {
  DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
  BREVO_API_KEY?: string;
  EMAIL_FROM?: string;
  EMAIL_FROM_NAME?: string;
};

type AppEnv = {
  Bindings: Bindings;
  Variables: { pool: Pool; userId: string };
};

const TYPES: readonly string[] = ["linkedin", "testimonial", "referral"];
const STATUSES: readonly string[] = ["pending", "approved", "converted", "published"];

const app = new Hono<AppEnv>();

// ---------- CORS (lets the Astro site on :4321 call this API) ----------
app.use(
  "/api/*",
  cors({
    origin: trustedOrigins,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
  }),
);

// ---------- One DB connection per request, closed after the response ----------
app.use("/api/*", async (c, next) => {
  const pool = new Pool({ connectionString: c.env.DATABASE_URL });
  c.set("pool", pool);
  await next();
  c.executionCtx.waitUntil(pool.end());
});

// ---------- Better Auth routes ----------
app.on(["GET", "POST"], "/api/auth/*", (c) => createAuth(c.env, c.get("pool")).handler(c.req.raw));

// ---------- Only logged-in users can pass ----------
const requireUser = createMiddleware<AppEnv>(async (c, next) => {
  const session = await createAuth(c.env, c.get("pool")).api.getSession({
    headers: c.req.raw.headers,
  });
  if (!session) return c.json({ error: "Unauthorized" }, 401);
  c.set("userId", session.user.id);
  await next();
});

// ---------- Activities (timeline) ----------

// List my activities (optional ?type=linkedin|testimonial|referral)
app.get("/api/activities", requireUser, async (c) => {
  const params: unknown[] = [c.get("userId")];
  let sql = "SELECT * FROM activity WHERE user_id = $1";
  const type = c.req.query("type");
  if (type && TYPES.includes(type)) {
    sql += " AND type = $2";
    params.push(type);
  }
  sql += " ORDER BY created_at DESC LIMIT 200";
  const { rows } = await c.get("pool").query(sql, params);
  return c.json(rows);
});

// Add an activity
app.post("/api/activities", requireUser, async (c) => {
  const body: any = await c.req.json().catch(() => null);
  if (!body || !TYPES.includes(body.type) || typeof body.title !== "string" || !body.title.trim()) {
    return c.json({ error: "Type and title are required" }, 400);
  }
  const url = typeof body.url === "string" ? body.url.trim() : "";
  if (url && !/^https?:\/\//i.test(url)) {
    return c.json({ error: "Link must start with http:// or https://" }, 400);
  }
  const status = body.type === "linkedin" ? "published" : "pending";

  const { rows } = await c.get("pool").query(
    `INSERT INTO activity (user_id, type, title, content, url, person_name, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      c.get("userId"),
      body.type,
      body.title.trim(),
      typeof body.content === "string" && body.content.trim() ? body.content.trim() : null,
      url || null,
      typeof body.personName === "string" && body.personName.trim() ? body.personName.trim() : null,
      status,
    ],
  );
  return c.json(rows[0], 201);
});

// Change status (approve a testimonial, mark a referral converted)
app.patch("/api/activities/:id", requireUser, async (c) => {
  const body: any = await c.req.json().catch(() => null);
  if (!body || !STATUSES.includes(body.status)) return c.json({ error: "Invalid status" }, 400);
  const { rows } = await c.get("pool").query(
    "UPDATE activity SET status = $1 WHERE id = $2 AND user_id = $3 RETURNING *",
    [body.status, c.req.param("id"), c.get("userId")],
  );
  if (!rows.length) return c.json({ error: "Not found" }, 404);
  return c.json(rows[0]);
});

// Delete an activity
app.delete("/api/activities/:id", requireUser, async (c) => {
  const { rowCount } = await c.get("pool").query(
    "DELETE FROM activity WHERE id = $1 AND user_id = $2",
    [c.req.param("id"), c.get("userId")],
  );
  if (!rowCount) return c.json({ error: "Not found" }, 404);
  return c.body(null, 204);
});

// DEV: fill the timeline with sample data so the dashboard isn't empty
app.post("/api/activities/sample", requireUser, async (c) => {
  await c.get("pool").query(
    `INSERT INTO activity (user_id, type, title, content, url, person_name, status, created_at) VALUES
      ($1, 'linkedin', 'Announced the ZenCube pilot on LinkedIn', 'Excited to share that we are starting our pilot program this month!', 'https://www.linkedin.com/', NULL, 'published', now() - interval '2 days'),
      ($1, 'testimonial', 'Onboarding was super smooth', 'The pilot helped our team get started in a single afternoon.', NULL, 'Sample User A', 'pending', now() - interval '4 days'),
      ($1, 'referral', 'Referred a classmate to the pilot', 'Shared the pilot link in our college group.', NULL, 'Sample User B', 'converted', now() - interval '9 days'),
      ($1, 'referral', 'Referred a friend from another college', NULL, NULL, 'Sample User C', 'pending', now() - interval '20 days'),
      ($1, 'testimonial', 'Great support from the team', 'Every question we had was answered the same day.', NULL, 'Sample User D', 'approved', now() - interval '35 days'),
      ($1, 'linkedin', 'Posted our first pilot results', 'Week 4 of the pilot: here is what we learned.', 'https://www.linkedin.com/', NULL, 'published', now() - interval '50 days'),
      ($1, 'referral', 'Referral from a hackathon contact', NULL, NULL, 'Sample User E', 'converted', now() - interval '75 days'),
      ($1, 'testimonial', 'Easy to track everything in one place', NULL, NULL, 'Sample User F', 'approved', now() - interval '110 days')`,
    [c.get("userId")],
  );
  return c.json({ ok: true }, 201);
});

// ---------- Reports ----------
app.get("/api/stats", requireUser, async (c) => {
  const pool = c.get("pool");
  const userId = c.get("userId");

  const totals = await pool.query(
    `SELECT type, status, COUNT(*)::int AS count
     FROM activity WHERE user_id = $1
     GROUP BY type, status`,
    [userId],
  );

  const monthly = await pool.query(
    `SELECT to_char(date_trunc('month', created_at), 'YYYY-MM') AS month, type, COUNT(*)::int AS count
     FROM activity
     WHERE user_id = $1 AND created_at >= date_trunc('month', now()) - interval '5 months'
     GROUP BY month, type
     ORDER BY month`,
    [userId],
  );

  return c.json({ totals: totals.rows, monthly: monthly.rows });
});

export default app;
