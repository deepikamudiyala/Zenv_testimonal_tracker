import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema/index";

/**
 * Creates a Drizzle client over Neon's HTTP driver.
 * HTTP is the right fit for Cloudflare Workers: no TCP sockets, no pool to manage,
 * and each request is a single round trip to Neon (ap-southeast-1 / Singapore).
 */
export function createDb(databaseUrl: string) {
  return drizzle({ client: neon(databaseUrl), schema, casing: "snake_case" });
}

export type Database = ReturnType<typeof createDb>;

export { schema };
export * from "./schema/index";
export { and, asc, avg, count, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";
