import { createAuth } from "@repo/auth/server";
import { createDb } from "@repo/db";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { HTTPException } from "hono/http-exception";
import { logger } from "hono/logger";
import { requireUser } from "./middleware";
import { adminRoutes } from "./routes/admin";
import { testimonialRoutes } from "./routes/testimonials";
import type { AppEnv } from "./types";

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

const routes = app
  .get("/health", (c) => c.json({ ok: true, time: new Date().toISOString() }))
  // better-auth handles /api/auth/* (sign up/in/out, get-session, OAuth callbacks…)
  .on(["GET", "POST"], "/api/auth/*", (c) => c.get("auth").handler(c.req.raw))
  .get("/api/me", requireUser, (c) => c.json({ user: c.get("user") }))
  .route("/api/testimonials", testimonialRoutes)
  .route("/api/admin", adminRoutes);

app.onError((err, c) => {
  if (err instanceof HTTPException) return c.json({ error: err.message }, err.status);
  console.error(err);
  return c.json({ error: "Internal Server Error" }, 500);
});

export default app;
export type AppType = typeof routes;
