# ListJet — web

Next.js 15 (App Router) front end and API for ListJet: bulk eBay listing
generation. Talks to Supabase for auth/data, Paddle for billing, and the
Python service in `listjet-api` for the actual generation pipeline.

Deploy and launch steps live in **[DEPLOY.md](./DEPLOY.md)** — this file
covers how the thing is put together.

---

## Run it

```bash
npm install
cp .env.local.example .env.local   # fill in Supabase + PYTHON_API_* at minimum
npm run dev                        # http://localhost:3000
npm test                           # vitest
npm run build                      # what Vercel runs
```

Everything in `.env.local.example` past the Supabase, Paddle, and
`PYTHON_API_*` blocks is optional and no-ops cleanly when unset — Sentry,
Plausible, Resend, Crisp, the admin dashboard, the demo video, and annual
billing all simply don't activate.

---

## How a generation actually runs

This is the part worth understanding before changing anything.

```
browser  →  POST /api/jobs        (reserve quota, insert generation_jobs row, return job_id)
         →  POST /jobs/claim-hint (fire-and-forget nudge, Python side)
Python worker
         →  claim_generation_job()  (FOR UPDATE SKIP LOCKED)
         →  spawn main.py subprocess, stream progress into the row
         →  finish(): write result, release (granted − rows produced)
browser  →  GET /api/jobs/[id]     (poll every 2s until terminal)
```

**Why a queue and not a request.** The original design streamed the run
over SSE from `/api/process-listings/stream`. That path is bounded by
Vercel's 300s function ceiling, which isn't ours to raise, and no amount
of timeout tuning fixes a run that legitimately takes longer than the
platform allows. It also died with the connection — closing the tab
killed the run. The queue has neither problem.

The SSE path still exists and still works. Set
`NEXT_PUBLIC_GENERATION_MODE=stream` to switch back to it. Both transports
emit the same `@@EVT@@` payloads and feed the same reducer (`applyEvent`
in `lib/useGenerationStream.ts`), so the UI is identical either way and
there is no second copy to keep in sync.

### Invariants — break these and you lose money or corrupt data

- **Quota is reserved atomically before the pipeline runs**, via
  `reserve_listing_usage()`, and always released. The worker reconciles
  `granted − rows_produced` on the way out. `/api/jobs` only releases if
  the enqueue itself failed, since at that point no worker will ever see
  the row.
- **Python's `account_id` is the STORE id, not the user id.** That's what
  keeps the dedupe registry isolated per store. The first store minted for
  each customer deliberately has `id = user_id` so pre-multi-store dedupe
  rows stayed correctly keyed — see `supabase-migration-stores.sql`.
- **Locked revise columns are enforced server-side.** Client-side locking
  is a UI affordance, not the control.
- **The Paddle webhook is the single source of truth for `plan` and
  `store_limit`.** No client-facing route writes those columns, ever.
- **`main.py`'s stdout must be drained concurrently with stderr.** Reading
  stderr to EOF first deadlocks: the child blocks writing past the ~64KB
  pipe buffer to an unread stdout, and both sides wait forever. This is
  what made 10-item runs work and 25-item runs hang.
- **`stores` has a select policy only.** Every write goes through
  `/api/stores` with the service-role client, which is what makes the paid
  store limit unbypassable. Don't add an `authenticated` update policy.

---

## Layout

| Path | What's there |
|---|---|
| `app/(marketing)/` | Landing, pricing, docs, legal. Server components. |
| `app/tool/` | The generation composer, preview, and CSV export. |
| `app/api/jobs/` | Enqueue, poll, cancel. The current generation path. |
| `app/api/process-listings/` | The older synchronous + SSE paths. |
| `app/api/paddle-webhook/` | Billing source of truth. Read the header comment. |
| `app/api/admin/` | Internal dashboard API, gated on `ADMIN_EMAILS`. |
| `lib/generation-request.ts` | Auth, store resolution, validation, quota — shared by every generation entry point. |
| `lib/observability.ts` | `reportError()`. Use it instead of bare `console.error`. |
| `lib/plans.ts` | Plan limits and prices. The only place they're defined. |
| `middleware.ts` | Auth gate for the ten app routes. |
| `supabase-*.sql` | Migrations. Order matters — see below. |

---

## Migration order

Run these in the Supabase SQL editor, in this order. Several are
order-dependent and running them out of sequence fails or silently does
the wrong thing.

1. `supabase-schema.sql` — base tables
2. `supabase-migration-launch.sql` — the `users` id/plan fixes
3. `supabase-migration-generation-runs.sql`
4. `supabase-migration-run-items.sql`
5. `supabase-migration-dedupe-registry.sql`
6. `supabase-migration-csv-storage.sql`
7. **`supabase-migration-daily-usage.sql`** — must come BEFORE the next one
8. **`supabase-migration-atomic-usage.sql`** — `reserve_listing_usage()`
   references the daily columns added above
9. `supabase-migration-stores.sql` — multi-store; backfills every existing
   user with one store
10. `supabase-migration-inventory-items.sql`
11. `supabase-migration-inventory-watch.sql`
12. `supabase-migration-category-rules.sql`
13. `supabase-migration-uk-marketplace.sql`
14. `supabase-migration-generation-jobs.sql` — the job queue
15. `supabase-migration-store-defaults.sql` — per-store defaults + welcome-email stamp
16. `supabase-migration-dedupe-lifecycle.sql` — lifecycle and quota fields, export RPC
17. `supabase-migration-job-cancellation.sql` — durable cancellation flag

Apply new migrations to staging first and verify existing schema and policies;
do not assume that every older migration can safely be rerun.

For the cancellation change, first apply both new migrations, then deploy the
updated Python worker, and only then deploy the updated web app. Drain active
jobs before switching versions: older workers only read the progress flag and
cannot see cancellation requests sent by the new web app. Confirm the worker
and web version against staging before repeating the sequence in production.

---

## Things that look like bugs but aren't

- **`stripe_customer_id`, `stripe_subscription_id`,
  `stripe_subscription_status`.** ListJet has never used Stripe. The
  schema predates the choice of Paddle and the columns were never renamed;
  they hold Paddle values. Renaming is a breaking migration across several
  routes for zero functional gain.
- **`--navy` and `--gold` CSS variables.** `--navy` is near-black and
  `--gold` is the brand orange. Historical names, flagged for a rename
  that hasn't happened yet.
- **No Tailwind.** The styling is hand-written CSS with `lj-`-prefixed
  classes in `app/product.css` (app) and `app/globals.css` (marketing).
  There is no `tailwind.config` and adding utility classes won't work.
- **Both generation hooks are called unconditionally in `app/tool/page.tsx`.**
  Rules of hooks — the feature flag picks which result to use, it can't
  pick which hook to call.
- **`window.location.origin` in a couple of client files.** Correct there:
  those URLs are consumed by the browser and must match the origin the
  customer is actually on. `SITE_URL` is for server-rendered absolute URLs.

---

## Environment variables

`.env.local.example` is the complete list and each entry is commented with
what happens when it's unset. Required to run at all:

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL. No trailing `/rest/v1` — that breaks dedupe and keyset rotation. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public. |
| `SUPABASE_SERVICE_ROLE_KEY` | **Bypasses RLS.** Server-only. Every route using it must check ownership explicitly. |
| `PYTHON_API_URL` | The `listjet-api` deployment. |
| `PYTHON_API_KEY` | Must equal `LISTJET_API_KEY` on the Python side. |

Required before taking real money: the `PADDLE_*` and
`NEXT_PUBLIC_PADDLE_*` block. See DEPLOY.md for the full launch checklist.
