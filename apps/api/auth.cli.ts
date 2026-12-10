import { Pool } from "pg";
import { createAuth } from "./src/lib/auth";

// Used only by the Better Auth CLI to create tables — not part of the app
export const auth = createAuth(
  { BETTER_AUTH_SECRET: "cli-only-secret-not-used-in-app", BETTER_AUTH_URL: "http://localhost:8787" },
  new Pool({ connectionString: process.env.DATABASE_URL_UNPOOLED }),
);
