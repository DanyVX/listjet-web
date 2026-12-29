# ListJet Web — Deploy & Launch Guide

> **Current relaunch:** Follow the [operations runbook](docs/relaunch/OPERATIONS.md) and [release gates](docs/relaunch/ROADMAP.md) first. The historical steps below describe configuration, not authorization to replay production migrations or charge a customer. Inventory the existing schema and rehearse on staging with backups.

## Run locally
```bash
npm install
npm run dev        # → http://localhost:3000
```
Copy `.env.local.example` to `.env.local` and fill in real values — the
app needs Supabase auth to work at all past the marketing pages.

## Database setup (Supabase)
1. supabase.com → your project → SQL Editor
2. **New project:** run `supabase-schema.sql` — creates `users`,
   `waitlist`, `paddle_processed_events`, RLS policies, and the
   auto-create-on-signup trigger.
   **Existing project with a live `users` table:** run
   `supabase-migration-launch.sql` instead — it safely migrates an
   existing table without dropping data. Read the comments at the top
   of that file before running it. Then run
   `supabase-migration-daily-usage.sql` to add the per-day usage
   columns for daily plan limits (new projects get them from the
   schema file). Finally run `supabase-migration-atomic-usage.sql` —
   it adds the `reserve_listing_usage` / `release_listing_usage`
   functions `/api/process-listings` uses to enforce plan limits
   atomically. **Required**: without it, `/generate` fails closed with
   a 503 rather than silently skipping quota enforcement.
   Then run the remaining feature migrations, **in this order** — the
   full ordered list is in [README.md](./README.md#migration-order),
   and the daily-usage → atomic-usage sequence above is the one that
   actually breaks if reversed:
   `generation-runs`, `run-items`, `dedupe-registry`, `csv-storage`,
   `stores`, `inventory-items`, `inventory-watch`, `category-rules`,
   `uk-marketplace`, `generation-jobs`, `store-defaults`, `dedupe-lifecycle`.

   `generation-jobs` is required for the current generation path — the
   web app enqueues into `generation_jobs` and the Python worker claims
   from it. Without it, generation fails unless you set
   `NEXT_PUBLIC_GENERATION_MODE=stream` to fall back to the old SSE
   path (which is capped by Vercel's 300s function limit).
3. Verify afterward:
   ```sql
   select column_name from information_schema.columns where table_name = 'users';
   select policyname, cmd from pg_policies where tablename = 'users';
   select tgname from pg_trigger where tgrelid = 'auth.users'::regclass;
   ```
   You should see `usage_reset_at` and `stripe_subscription_status` as
   columns, a `users read own row` select policy, and an
   `on_auth_user_created` trigger.
4. Project Settings → API → copy the Project URL, anon public key, and
   service_role key into `.env.local`.
5. Authentication → Providers → Email: decide whether to require email
   confirmation. The auth page handles both cases, but test whichever
   one you choose before launch.

## Payments setup (Paddle)
1. paddle.com → create Starter / Professional / Business products with
   monthly prices matching `lib/plans.ts` ($19 / $49 / $99). The Free
   tier needs no Paddle product; Enterprise is contact-only. Copy each
   price id (`pri_...`) into `.env.local`.
2. Developer tools → Authentication → create an API key with
   **Subscription (Write)** permission → `PADDLE_API_KEY`.
3. Developer tools → Notifications → create a destination:
   - URL: `https://YOUR-DOMAIN/api/paddle-webhook`
   - Events: `subscription.activated`, `subscription.updated`,
     `subscription.canceled`
   - Copy the signing secret → `PADDLE_WEBHOOK_SECRET`.
4. Client-side Settings → get your client-side token →
   `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`.
5. **Test the whole loop in sandbox first**: `NEXT_PUBLIC_PADDLE_ENV=sandbox`,
   checkout with a Paddle test card, confirm the webhook fires and the
   user's `plan` updates in Supabase, then cancel and confirm it reverts
   to `none` (the Free tier) at period end.
6. **Going live**: flip `NEXT_PUBLIC_PADDLE_ENV=production`, and create a
   *separate* live-mode webhook destination in Paddle pointing at the
   same URL (sandbox and production have independent webhook configs).
   Confirm your Paddle account is approved for live payments.

## ListJet Python API (the tool backend)
`PYTHON_API_URL` must point at your deployed backend (e.g.
`https://listjet-api.onrender.com`), and `PYTHON_API_KEY` must match
`LISTJET_API_KEY` on that service. On Render's free tier the service
sleeps after 15 minutes idle — the first generation after a sleep can
take 30–60s to wake up. Consider a paid tier before launch if that
delay would be a bad first impression for paying customers.

## Deploy to Vercel
1. Push this repo to GitHub.
2. vercel.com → Add New Project → import the repo. Next.js is
   auto-detected, no build config needed.
3. Settings → Environment Variables → add every variable from
   `.env.local.example` with real production values.
4. Deploy. Every push to `main` auto-deploys from here on.

## Before accepting real payments — checklist
- [ ] `supabase-migration-launch.sql` applied and verified (see queries above)
- [ ] `supabase-migration-daily-usage.sql` applied, THEN `supabase-migration-atomic-usage.sql` (order matters)
- [ ] `supabase-migration-generation-jobs.sql` applied — the current generation path needs it
- [ ] `supabase-migration-store-defaults.sql` applied
- [ ] `supabase-migration-dedupe-lifecycle.sql` applied after dedupe registry and generation jobs; verify export RPC, job quota/error columns and RLS
- [ ] Python service has `SUPABASE_URL` (bare, no trailing `/rest/v1`) and `SUPABASE_SERVICE_ROLE_KEY`, and `/health` reports `worker.enabled: true`
- [ ] Required environment variables set for the correct environment; optional integrations only if used
- [ ] `NEXT_PUBLIC_PADDLE_ENV=production` and Paddle account approved for live mode
- [ ] Live-mode webhook destination created in Paddle, pointing at your real domain
- [ ] Full loop tested end-to-end in **sandbox**: signup → checkout → webhook → plan active → generate a listing → cancel → plan reverts
- [ ] Same loop re-tested in **production** with a real card before opening signups
- [ ] Backend (`PYTHON_API_URL`) reachable and warmed up
- [ ] Someone is watching Vercel function logs for the first week for webhook failures
- [ ] `NEXT_PUBLIC_SITE_URL` set to the real domain (email links and OG tags use it)
- [ ] `RESEND_API_KEY` + a verified `RESEND_FROM` if you want lifecycle email (optional)
- [ ] `ADMIN_EMAILS` set if you want the /admin dashboard (unset = nobody, which is safe)
- [ ] `SENTRY_DSN` set on both Vercel and Render, with an alert rule on the unrecognised-price-ID error
- [ ] UptimeRobot monitors created (see **Monitoring & uptime** below)

## Monitoring & uptime

Three layers, all of which no-op cleanly if you skip them:

**Errors — Sentry.** Set `SENTRY_DSN` in Vercel and on Render. Without
it the app just logs to console as before. Everything routes through
`reportError()` (web) / `report_error()` (API), so the console line you
read while debugging always stays. Alerts worth configuring first:

- `Paddle webhook: ACTIVE subscription with unrecognised price ID` —
  a customer paid and got nothing. Page yourself on this one.
- `produced no parseable JSON` — the generation pipeline died.
- `job crashed` / `generation worker tick failed` — the background
  worker is unhealthy.

**Analytics — Plausible.** Set `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` to the
domain you registered there. Leave it unset on preview deploys.

**Uptime — UptimeRobot** (free tier is enough):

| Monitor | URL | Interval | Alert when |
|---|---|---|---|
| Web app | `https://<your-domain>/` | 5 min | Not HTTP 200 |
| Full stack | `https://<your-domain>/api/status` | 5 min | Keyword `"overall":"operational"` **not** found |
| Backend direct | `https://<render-app>.onrender.com/health` | 5 min | Not HTTP 200 |

`/api/status` is the one that matters — it pings the Python backend with
a 3s timeout and reports four things: the app, the generation API, the
**job worker** (stale if it hasn't polled in 60s, which is what makes
queued generations silently sit forever), and whether eBay credentials
are configured. Use UptimeRobot's *keyword* monitor type rather than
HTTP-status: the route returns 200 even when a dependency is degraded,
because a status page that 500s tells you nothing.

The backend-direct monitor doubles as a keep-warm ping for Render's free
tier, which spins down after ~15 minutes idle — a cold start is 30s+ of
a customer staring at a spinner.

## Custom domain
Vercel project → Settings → Domains → add yours → follow the DNS
instructions (CNAME to cname.vercel-dns.com). Propagation: minutes to
hours. Remember to update the Paddle webhook URL and
`metadataBase`/OG URLs in `app/layout.tsx` if the domain changes.
