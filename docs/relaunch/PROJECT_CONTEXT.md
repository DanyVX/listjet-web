# Project context and architecture

## Product and original objective
ListJet evolved from a seller's Python/CSV automation into a SaaS for eBay listing operations. The original pain is the time and errors in manually preparing large batches. The owner reports the July product was tested successfully, then stopped due to large-batch failures around 200 listings and expired/outdated subscriptions. Do not misinterpret that recollection as evidence that the *current* code or cloud deployment works.

**Launch proposition:** prepare compliant, accurate bulk-upload CSVs for sellers who own inventory or have authorized wholesale/catalogue relationships. Use manually reviewed listing data and authorized images/content; never promise automatic publishing or marketplace compliance merely because Browse API access exists. A seller remains responsible for fulfillment, rights and listing accuracy. See COMMERCIAL.md for mandatory scope/approval review.

### Core journey
1. Signup, confirm email, sign in; choose/create an owned store and marketplace (US/UK implemented).
2. Choose supplier/keyword search or explicit eBay IDs; set category, condition, shipping, returns, quantity, location and pricing strategy.
3. Submit a job; reserve listing allowance; discover/fetch eligible items; detect duplicate/rejected items; calculate prices + fees; produce grounded titles, descriptions, details and image references.
4. Recover progress even after navigation/reload; show failures, skipped items and actual count, never label a preview as uploaded.
5. Review and edit; validate after edits; prepare CSV, export eBay upload + tracking data; manually upload in Seller Hub and import actual result where supported. Confirm only actual successful rows as uploaded.
6. See history, exports and inventory; maintain per-store isolation. Billing controls subscription, store limit, usage. Admin/support monitor failures.

### Repository baseline
| Repo | Inspected main commit | CI evidence |
|---|---|---|
| [listjet-web](https://github.com/DanyVX/listjet-web) | [e36813583a243374083b2ea6239097e469c38ae5](https://github.com/DanyVX/listjet-web/commit/e36813583a243374083b2ea6239097e469c38ae5) | [passing](https://github.com/DanyVX/listjet-web/actions/runs/47275614396) |
| [listjet-api](https://github.com/DanyVX/listjet-api) | [427c275aab23594e39cedec518eb1b8ebf29f53f](https://github.com/DanyVX/listjet-api/commit/427c275aab23594e39cedec518eb1b8ebf29f53f) | [passing](https://github.com/DanyVX/listjet-api/actions/runs/46174150296) |

163 web files (159 text retrieved), 39 API files; reviewed critical code and history, not a fully executed audit. Web CI runs npm ci, tests, TypeScript check, next build (placeholder env); API CI installs dev dependencies, pytest and compileall. No live production test from this audit; local clone encountered a certificate issue, source read via GitHub. After docs are pushed, record new main SHAs as distinct from the code baseline.

## History / why it stalled
- July 6–10: web, Python, auth, billing and baseline generation.
- July 11–25: explicit ID/supplier discovery, confidence gating, multiple pricing modes, AI fallback, UI rebuild, multi-store isolation, US/UK and inventory/CSV revision.
- July 27: [API #24 parallel fetch](https://github.com/DanyVX/listjet-api/pull/24); [#25 fix pipe deadlock](https://github.com/DanyVX/listjet-api/pull/25) reproduced output blocking in isolation and tested concurrent drain at 1, 5, 10 and 20 MB. Real large runs were still unchecked in PRs.
- July 31: [web #43 money/auth hardening](https://github.com/DanyVX/listjet-web/pull/43), [#44 persistent queue](https://github.com/DanyVX/listjet-web/pull/44), [API #28 worker](https://github.com/DanyVX/listjet-api/pull/28). Explicit item-ID cap raised to 500 in queue path, old streaming cap remains 200. Both halves and new SQL must deploy together; real sign-in/generation not tested in that PR.
- August: design tokens and job loop refinements.
- Nov 28: HCI remediation [web #46](https://github.com/DanyVX/listjet-web/pull/46), [API #29](https://github.com/DanyVX/listjet-api/pull/29), new dedupe states, export eligibility, offline tests and structured errors; lifecycle migration not added to ordered deploy docs.
- Dec 4: [web #48](https://github.com/DanyVX/listjet-web/pull/48) restores jobs via user/store-scoped browser storage; live signed-in verification still outstanding.

## System map
```
Browser / Next.js on web host
    -> Supabase Auth JWT; server routes verify ownership & limits
    -> POST /api/jobs: reserve allowance + enqueue generation_jobs
    -> best-effort POST /jobs/claim-hint
    -> GET /api/jobs/[id]: poll (2s), recovery, cancel, export
Supabase Postgres: users, stores, generation_jobs, runs/items,
    inventory, dedupe_seen_items, keyset usage, Paddle events
    -> claim_generation_job() FOR UPDATE SKIP LOCKED
Python FastAPI worker (server.py) -> subprocess core/main.py
    -> eBay Browse API + OAuth / authorized data -> search/build/pricing/validate
    -> CSV results + progress -> DB/export storage -> review/download in web
Paddle -> signed webhook -> plan/store entitlements
Monitoring: /api/status -> /health; optional Sentry/resend/analytics
```

### Web map
- `app/tool/page.tsx`, `components/pipeline/*`: compose, preview, validation, workflow.
- `app/api/jobs/*`, `lib/generation-request.ts`, `lib/useGenerationJob.ts`, `lib/job-recovery.ts`: job contract, polling/recovery.
- `app/api/process-listings/*`, `lib/useGenerationStream.ts`: legacy paths, compatible event reducer. Do not make legacy bypass safer queue constraints; disable for launch unless explicitly verified.
- `app/api/paddle-webhook/route.ts`, `lib/plans.ts`, `lib/paddle.ts`, `lib/usePaddle.ts`, billing routes: payments and plan entitlements.
- `supabase-*.sql`: schema, RLS, quota, stores, usage, export tracking.
- `app/dashboard`, inventory, listings, exports, stores, categories, settings: secondary workflows.
- `middleware.ts`, `lib/supabase*.ts`, `lib/stores-server.ts`: authentication and isolation.

### API map
- `server.py`: auth key check, FastAPI routes, queue loop, subprocess lifecycle, health and final result.
- `core/jobs.py`: Supabase REST/RPC job operations and quota release.
- `core/main.py`: pipeline orchestration, concurrent detail fetch and row build.
- `core/auth.py`, `core/search.py`, `core/config.py`: tokens, API calls, quota, settings.
- `core/build.py`, `core/describe.py`, `core/ai_writer.py`, `core/pricing.py`, `core/validate.py`: factual metadata, pricing, optional AI text and file validity.
- `core/dedupe.py`, `core/merge.py`, `core/sheets.py`: dedupe lifecycle, tracking, optional integrations.

### Known limits / current assumed configuration
- Default job transport unless `NEXT_PUBLIC_GENERATION_MODE=stream`; explicit IDs 500, legacy stream 200; API max_items schema and hard cap differ from ID cap. Define one honest supported run limit after load test, enforce consistently in both repos and UI.
- Worker default timeout 1800 seconds; default semaphore 4 but only one queued job is claimed/awaited per process. Item fetch concurrency default 8, not equivalent to 8 customer jobs. Browser polling cap 45 min.
- Plan code current: Free 25/month (10/day), Starter $19/600, Professional $49/1600, Business $99/3000, paid daily caps equal monthly, extra store multiplier, annual prices separate. These are code values; payment account/price IDs/current approval and provider invoices unverified.
- Render blueprint free; deployed service actual plan unknown. Vercel, Supabase, eBay keys, Paddle, email, custom domain and monitoring need inventory. Never assume previous subscriptions, configuration or real customer count.

## Preserve the product's value
Do not throw away the tested Python engine. Treat broad dashboard polish, direct marketplace upload, new marketplaces, autonomous scraping, arbitrary supplier integrations, AI agents and extra analytics as post-launch unless policy or verified customer needs make one essential. A smaller reliable supported workflow is preferable to a large broken one.
