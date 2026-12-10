import { Hono } from "hono";
import { cors } from "hono/cors";
import { Pool } from "@neondatabase/serverless";
import { createAuth, trustedOrigins } from "./lib/auth";

type Bindings = {
  DATABASE_URL: string;
  BETTER_AUTH_SECRET: string;
  BETTER_AUTH_URL: string;
};

const app = new Hono<{ Bindings: Bindings }>();

app.use(
  "/api/*",
  cors({
    origin: trustedOrigins,
    credentials: true,
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "OPTIONS"],
  }),
);

// All Better Auth routes (sign-up, sign-in, email-otp, session...)
app.on(["GET", "POST"], "/api/auth/*", async (c) => {
  const pool = new Pool({ connectionString: c.env.DATABASE_URL });
  const auth = createAuth(c.env, pool);
  const res = await auth.handler(c.req.raw);
  c.executionCtx.waitUntil(pool.end()); // close the DB connection after responding
  return res;
});

// Example protected route
app.get("/api/me", async (c) => {
  const pool = new Pool({ connectionString: c.env.DATABASE_URL });
  const auth = createAuth(c.env, pool);
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  c.executionCtx.waitUntil(pool.end());
  if (!session) return c.json({ error: "Unauthorized" }, 401);
  return c.json(session.user);
});

export default app;