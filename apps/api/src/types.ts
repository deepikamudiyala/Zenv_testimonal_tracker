import type { createAuth, Session } from "@repo/auth/server";
import type { Database } from "@repo/db";
import type { Bindings } from "./env";

type Variables = {
  db: Database;
  auth: ReturnType<typeof createAuth>;
  user: Session["user"] | null;
  session: Session["session"] | null;
};

export type AppEnv = { Bindings: Bindings; Variables: Variables };
