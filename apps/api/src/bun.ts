// Local development on Bun (`bun run dev:bun`). Production runs on Cloudflare Workers.
// Bun auto-loads .env files; bindings come from process.env instead of Worker env.
import app from "./app";
import type { Bindings } from "./env";

const env = process.env as unknown as Bindings;
const port = Number(process.env.PORT ?? 8787);

// Minimal stand-in for the Workers ExecutionContext so `waitUntil` works under Bun.
const executionCtx = {
  waitUntil: (p: Promise<unknown>) => void p.catch(console.error),
  passThroughOnException: () => {},
  props: {},
} as unknown as ExecutionContext;

Bun.serve({ port, fetch: (req) => app.fetch(req, env, executionCtx) });

console.info(`API (bun) listening on http://localhost:${port}`);
