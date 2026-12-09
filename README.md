# Zenv Tracker

Testimonial tracker: people submit testimonials (public form or signed in), admins moderate them, and approved ones appear on a public wall. Authors are synced to Zoho CRM as leads. Full-stack TypeScript monorepo; everything deploys to **Cloudflare Workers**.

## How it works

1. **Submit:** visitors use the form on the Astro site (`/submit`), or signed-in users use the Next.js app, where they can also track status and withdraw their testimonials.
2. **Moderate:** in the admin panel, admins approve, reject, feature or delete testimonials and see stats.
3. **Publish:** approved testimonials (featured first) show on the Astro wall, fetched live from the API, so no site rebuild is needed.
4. **CRM:** every author is upserted into Zoho CRM as a Lead (source "Testimonial"). The sync status is shown in the admin panel, with a retry button.

A testimonial has: name, email (private), role, company, photo URL, message (10–1000 chars), rating 1–5, status (`pending` / `approved` / `rejected`), featured flag.

| Layer          | Tech                                                                 | Where                             |
| -------------- | -------------------------------------------------------------------- | --------------------------------- |
| Database       | Postgres on **Neon** (AWS `ap-southeast-1`, Singapore) + Drizzle ORM | `packages/db`                     |
| Backend API    | **Hono** (runs on Workers in prod, Bun or Wrangler locally)          | `apps/api`                        |
| Auth           | **better-auth** (email/password, optional Google)                    | `packages/auth`                   |
| Marketing site | **Astro** (static)                                                   | `apps/web`                        |
| Product app    | **Next.js** (dynamic, SSR via `@opennextjs/cloudflare`)              | `apps/app`                        |
| Admin panel    | **Vite** + React (client-side rendered SPA)                          | `apps/admin`                      |
| CRM            | **Zoho CRM** REST client (lead upsert)                               | `packages/zoho`                   |
| Monorepo       | **Turborepo** + Bun workspaces                                       | `turbo.json`                      |
| Lint / format  | **Oxlint** (linter) + **Oxfmt** (formatter)                          | `.oxlintrc.json`, `.oxfmtrc.json` |

```
apps/
  api/     Hono API        → worker "zenv-tracker-api"    :8787
  web/     Astro static    → worker "zenv-tracker-web"    :4321
  app/     Next.js         → worker "zenv-tracker-app"    :3000
  admin/   Vite React SPA  → worker "zenv-tracker-admin"  :5173
packages/
  db/        Drizzle schema, Neon client, migrations
  auth/      better-auth server factory + React client
  zoho/      Zoho CRM client (fetch-only, Workers-safe)
  tsconfig/  Shared TS configs
```

## Getting started

Prerequisites: [Bun](https://bun.sh) ≥ 1.4 and a Cloudflare account.

```bash
bun install
cp .env.example .env                      # fill in Neon + auth secret
cp apps/api/.dev.vars.example apps/api/.dev.vars
bun run db:migrate                        # create tables in Neon
bun run dev                               # starts all four apps
```

### 1. Neon (Singapore)

1. Create a project at [console.neon.tech](https://console.neon.tech), region **AWS Asia Pacific 1 (Singapore)**.
2. Copy the **pooled** connection string into `DATABASE_URL` and the **direct** one into `DATABASE_URL_UNPOOLED`.
3. `bun run db:migrate` applies `packages/db/drizzle/*.sql`. After changing the schema, run `bun run db:generate` then `bun run db:migrate`.

The API Worker uses Neon's HTTP driver and `placement: smart`, so Cloudflare runs it near Singapore to keep DB round trips short.

### 2. better-auth

- `BETTER_AUTH_SECRET`: `openssl rand -base64 32`
- `BETTER_AUTH_URL`: public URL of the API worker.
- `TRUSTED_ORIGINS`: comma-separated frontend origins (web, app, admin).
- In production, serve everything under one parent domain (e.g. `api.example.com`, `app.example.com`, `admin.example.com`) and set `COOKIE_DOMAIN=example.com` so the session cookie is shared.
- To make someone an admin: `update "user" set role = 'admin' where email = 'you@example.com';`

### 3. Zoho CRM (optional)

1. In the [Zoho API Console](https://api-console.zoho.in) create a **Self Client**.
2. Generate a grant code with scope `ZohoCRM.modules.leads.ALL`, exchange it for a refresh token.
3. Set `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`, and `ZOHO_DC` (`in` for India accounts, `com` for global).

When a testimonial is submitted, the author is upserted into Zoho as a Lead in the background (`waitUntil`). Without Zoho credentials the sync is marked `skipped`.

## Scripts

| Command               | What it does                               |
| --------------------- | ------------------------------------------ |
| `bun run dev`         | Run all apps in parallel (Turborepo)       |
| `bun run build`       | Build all apps                             |
| `bun run typecheck`   | Type-check every workspace                 |
| `bun run lint`        | Oxlint                                     |
| `bun run format`      | Oxfmt (write); `format:check` for CI       |
| `bun run db:generate` | Generate SQL migration from schema changes |
| `bun run db:migrate`  | Apply migrations to Neon                   |
| `bun run db:studio`   | Drizzle Studio                             |
| `bun run deploy`      | Deploy all apps with Wrangler              |

Run one app: `bunx turbo run dev --filter=api` (or `web`, `app`, `admin`).
API on plain Bun instead of the Workers runtime: `bun --cwd apps/api run dev:bun`.

## API

| Method | Path                                 | Auth  | Description                                      |
| ------ | ------------------------------------ | ----- | ------------------------------------------------ |
| GET    | `/health`                            | –     | Health check                                     |
| *      | `/api/auth/*`                        | –     | better-auth (sign up/in/out, session)            |
| GET    | `/api/me`                            | user  | Current user                                     |
| GET    | `/api/testimonials?limit=&featured=` | –     | Approved testimonials (no emails)                |
| POST   | `/api/testimonials`                  | –     | Submit (linked to the user if signed in)         |
| GET    | `/api/testimonials/mine`             | user  | Your testimonials with status                    |
| DELETE | `/api/testimonials/mine/:id`         | user  | Withdraw your testimonial                        |
| GET    | `/api/admin/stats`                   | admin | Counts by status, average rating, featured count |
| GET    | `/api/admin/testimonials?status=`    | admin | All testimonials (incl. email, CRM status)       |
| PATCH  | `/api/admin/testimonials/:id`        | admin | `{ status?, featured? }`                         |
| POST   | `/api/admin/testimonials/:id/resync` | admin | Retry the Zoho sync                              |
| DELETE | `/api/admin/testimonials/:id`        | admin | Delete                                           |

The public submit endpoint has a hidden honeypot field (`website`) to stop simple spam bots.

## Deploying to Cloudflare Workers

One-time:

```bash
bunx wrangler login
cd apps/api
bunx wrangler secret put DATABASE_URL --env production
bunx wrangler secret put BETTER_AUTH_SECRET --env production
bunx wrangler secret put ZOHO_CLIENT_ID --env production       # optional
bunx wrangler secret put ZOHO_CLIENT_SECRET --env production   # optional
bunx wrangler secret put ZOHO_REFRESH_TOKEN --env production   # optional
```

Update the production `vars` in `apps/api/wrangler.jsonc` with your real domains, then `bun run deploy`.

### GitHub Actions

- **CI** (`.github/workflows/ci.yml`): lint, format check, typecheck and build on every PR and push.
- **Deploy** (`.github/workflows/deploy.yml`): deploys all four workers on push to `main`. Enable it by adding:
  - Secrets: `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers"), `CLOUDFLARE_ACCOUNT_ID`
  - Variables: `DEPLOY_ENABLED=true`, `PUBLIC_API_URL`, `NEXT_PUBLIC_API_URL`, `VITE_API_URL`
