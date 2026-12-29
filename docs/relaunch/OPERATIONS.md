# Recovery, infrastructure & operations runbook

## A. Restore access without destroying data (R02)
Use existing authorized accounts/connectors before asking owner. No guesses about live project names or credentials. These repos are public; never write actual secrets, private account identifiers, customer data, full logs, tokens, payment details, screenshots, dumps or access instructions exposing credentials into Git. Do not renew subscriptions, remove data, reset keys, or deploy to production without appropriate approvals. Record only checked date, status, redacted evidence link, next action.

| Service | Dashboard/entry | Read-only inventory + recovery decision |
|---|---|---|
| GitHub | https://github.com/DanyVX/listjet-web and https://github.com/DanyVX/listjet-api | Main refs, CI, compare deployed ref, existing branches/PRs, permissions. Use authenticated clone/connector; do not turn off TLS verification. |
| Vercel | https://vercel.com/dashboard | Find existing linked project (known prior public URL https://listjet-web.vercel.app/; not verified live). Inspect deployments/commit, domains, cert, env presence by environment, commercial plan restrictions, invoices/limits. Determine preview/staging vs prod. |
| Render | https://dashboard.render.com | Existing service linked to API repo, deploy SHA, runtime/start/build commands, plan/workspace state, logs, resource peaks, available worker. Free blueprint is not proof of currently running instance. |
| Supabase | https://supabase.com/dashboard | Identify existing project, pause state, data/backups/restore window, auth settings/URLs/email confirmation, table/RPC/column versions, RLS/storage policies, row totals and job/entitlement counts. Do not expose row contents. Restore existing authorized instance rather than create a duplicate by default. |
| eBay developer | https://developer.ebay.com/ | Production vs sandbox credentials, current keyset/app approvals, actual API usage limits and authorized use scope; check status and approved test budget. No keyset rotation as limit evasion. |
| Paddle | https://vendors.paddle.com/ | Sandbox/live distinction, approval, actual active subscriptions and reconciliation, current product/price configuration, webhook destination and retry logs, payment portal/refund settings. Never create/change a live transaction or cancellation as a test without authorization. |
| Domain, email, monitoring | existing host/domain/Resend/Sentry dashboard | Confirm owner, expiry, DNS TLS, auth redirect and email delivery; optional email/telemetry only if configured and privacy reviewed. Confirm alerts route to owner/support. |

If no access: collect one consolidated action list (provider/project, permission needed; prefer secure collaborator invitation or owner setting env via dashboard; never request secrets in public messages/files), record BLOCKED in private context and redacted checkpoint, continue local work. Distinguish expired infrastructure plan from outdated customer subscription configuration. Only subscribe when approved cost/benefit is recorded.

## B. Repro local + staging
Prereq: isolate test accounts and projects. Use example env files, never commit real .env or .env.local. Pin actual commit and runtime. Do not rely on local clone if unavailable: use authorized GitHub connector to read/edit branches; run CI and record lack of local test. Use official package registries via allowed network. Never work around TLS or access restrictions.

Web (CI Node 24 at baseline):
```sh
npm ci
npm test
npx tsc --noEmit
npm run build
npm run dev
```
For CI build use clearly fake public Supabase URL/key and dummy service role only where no network call occurs; don't deploy placeholders. Local integration tests require actual disposable Supabase/project or emulator with seeded test users.

API (CI Python 3.11 at baseline):
```sh
python -m venv .venv
# activate for your OS
python -m pip install -r requirements-dev.txt
python -m pytest tests/ -q
python -m compileall -q server.py core/
uvicorn server:app --host 127.0.0.1 --port 8000
```
Use mocked upstream network and least-privileged test credentials. CI deterministic; no live payment/API requests on every push. A genuine signed-in staging test uses sandbox or controlled authorized live data, never production write by accident.

### Environment map (names only)
Use .env.local.example and .env.example as authoritative current references; confirm new changes in code.
| Scope | Required/conditional |
|---|---|
| Web auth/data | NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (server-only) |
| Web → API | PYTHON_API_URL, PYTHON_API_KEY (must equal API LISTJET_API_KEY, server-only) |
| Web generation | NEXT_PUBLIC_GENERATION_MODE normally unset/default queue; legacy stream not a product workaround unless separately proven/tested. |
| API | EBAY_APP_ID / EBAY_CERT_ID or approved numbered sets; LISTJET_API_KEY, SUPABASE_URL bare project URL (not /rest/v1), SUPABASE_SERVICE_ROLE_KEY. Never enable LISTJET_ALLOW_NO_AUTH in production. |
| API controlled runtime | LISTJET_MAX_ITEMS, LISTJET_MAX_CONCURRENT, LISTJET_FETCH_CONCURRENCY, LISTJET_JOB_TIMEOUT, LISTJET_JOB_POLL_SECONDS, LISTJET_JOB_STALE_SECONDS, WEB_CONCURRENCY, EBAY_DAILY_CALL_LIMIT; inspect actual configs and approved upstream limits before tuning. |
| Billing sandbox/live | NEXT_PUBLIC_PADDLE_ENV, NEXT_PUBLIC_PADDLE_CLIENT_TOKEN, NEXT_PUBLIC_PADDLE_PRICE_STARTER/PROFESSIONAL/BUSINESS, corresponding _ANNUAL if enabled, PADDLE_API_KEY, PADDLE_WEBHOOK_SECRET. |
| Optional | NEXT_PUBLIC_SITE_URL (auth redirects/canonical links), SENTRY_DSN/NEXT_PUBLIC_SENTRY_DSN, ADMIN_EMAILS, RESEND_API_KEY/RESEND_FROM, demo/analytics/support toggles, optional AI provider keys. AI failure must not block generation. |

Use separate secret values for environments; review gitignore, server-only modules and client bundle, mask logs, rotate compromised keys securely only with coordinated authority. Match web/API shared key and Supabase project per environment. If rotating, use coordinated transition and confirm both ends. Never expose service role publicly.

## C. Database migration strategy
Existing repo ordered migrations at baseline:
1. supabase-schema.sql (empty test DB only; existing DB inspect first)
2. supabase-migration-launch.sql
3. supabase-migration-generation-runs.sql
4. supabase-migration-run-items.sql
5. supabase-migration-dedupe-registry.sql
6. supabase-migration-csv-storage.sql
7. supabase-migration-daily-usage.sql
8. supabase-migration-atomic-usage.sql
9. supabase-migration-stores.sql
10. supabase-migration-inventory-items.sql
11. supabase-migration-inventory-watch.sql
12. supabase-migration-category-rules.sql
13. supabase-migration-uk-marketplace.sql
14. supabase-migration-generation-jobs.sql
15. supabase-migration-store-defaults.sql
16. supabase-migration-dedupe-lifecycle.sql (critical missing from old docs, requires dedupe/jobs etc).

**Not a command to replay blindly.** Read code and inventory actual pg_catalog/information_schema/pg_policies, columns/defaults/checks/constraints/indexes/triggers, storage bucket and grants/functions. Some scripts use CREATE POLICY without IF NOT EXISTS; verify actual idempotency; launch migration warns about legacy users FK. Don't rekey users or delete duplicate active rows without a tested mapping/recovery. Save private backup or snapshot according to provider/retention; record only proof/date and restore drill. Verify clean DB and representative existing schema upgrade including legacy dedupe rows and historical usage. Add new forward migrations for R04 onward, version/checksum and applied history; use staging SQL first and gated migration release. Test partially migrated and retry behavior. Verify RLS positive/negative by anon/authenticated distinct users, service role server-only; function grants service role only where required; private signed export links scoped to owner. Verify auth trigger creates one user row and first store mapping preserves existing dedupe identity.

## D. Release sequencing & rollback
1. Freeze sale/production new submissions as needed with a safe feature flag or maintenance gate (implement and test first). Drain/settle in-flight jobs; record job and quota summary. Keep customer exports accessible if safe.
2. Freeze paired code versions and migration checksum list, approvals/cost/limits, rollback plan and on-call operator. Run CI and all staging gates. Back up DB and artifact metadata; test restoration in nonprod.
3. Apply additive SQL to staging, deploy compatible backend then compatible web, run QA smoke suite and migrations/contract tests. If order differs, explain compatibility and use feature flag; never let new web require columns old DB lacks.
4. Owner-authorized production release: apply only reviewed additive migrations, then API + web in compatible order; verify auth, worker ready and configuration, test redacted operational metrics. Keep checkout/registrations restricted until readiness confirmed.
5. Sandbox billing end-to-end; production smoke limited to approved users/data. Only real payment with explicit approval (including refund/cancel if needed). Compare local plan to provider. Verify 500 test on comparable staging and limited real approved batch; monitor actual capacity.
6. Roll back code to previously compatible commit if critical regression (not force-push); preserve additive DB migrations if backward compatible. Pause enqueue and sale, reconcile held/in-flight jobs, restore customer access and report incident. Never run destructive downgrade to hide failed release. Roll forward with validated fix. If DB restore needed, preserve forensic/data deltas, authorize and test recovery.

## E. Observability, incident and backup
Track request/job correlation IDs, safe tenant pseudonyms, queued/running/terminal counts, age oldest queued, heartbeat/lease, completion latency per batch size, actual result/skip/error counts, reserve/charged/released/pending, API calls/429s, CPU/RSS/OOM, storage and egress, signed webhook failures/unknown price/mismatches and checkout success. Redact API keys, raw payloads, personal & payment data. Public /health and /api/status must not disclose IDs/keys; authenticated admin only for detailed troubleshooting.

Proposed initial alerts (validate/tune): worker not ready >2 min while jobs queued; oldest queued >10 min; stale lease beyond lease TTL; any unreconciled terminal quota or paid entitlement mismatch; three consecutive job failures; repeated 429 or >80% approved daily API budget; memory >80% sustained or any OOM; billing webhook consecutive failures; storage approaching configured cap; backup missed. Use independent readiness (DB + worker + API credential state) and liveness. Alert owner with job correlation and diagnostic steps, don't publish private logs.

Incident procedure:
- Sev1 money/data/tenant leak or systemic blocked generation: pause new jobs/payments, preserve evidence, warn owner immediately, reconcile impacted accounts privately, restore or roll back, test and get go/no-go before reopen. No refunds/real mutations without appropriate authority.
- Sev2 elevated failures/latency: cap admission, retry only safe/idempotent requests, inspect upstream/queue/resource metrics, fix and monitor.
- Sev3 isolated UX: support and backlog; no scope drift.
- Daily during pilot: inspect stalled jobs, quota/payment discrepancies, fresh backups, API budget, provider invoices, support queue. Weekly: review restore readiness, dependency alerts, errors, costs, retention. Establish RPO/RTO target (proposed pilot RPO ≤24h, RTO ≤4h; test before promise), private backup retention/access and documented restore rehearsal.

## F. Hosting decision
Keep the existing stack unless cost/benchmark evidence warrants replacement. Free web services are fine for development only; Render explicitly warns against free production use (https://render.com/docs/free) and documents idle spin-down (https://render.com/articles/do-render-apps-sleep-or-have-cold-starts). Vercel Hobby terms restrict use to personal/noncommercial (https://vercel.com/legal/terms); use permitted commercial plan/alternative for sales. Supabase free can pause and lacks automated daily backups (https://supabase.com/docs/guides/deployment/going-into-prod, https://supabase.com/docs/guides/platform/free-project-pausing). Verify current terms/prices/account status at decision time.
Evaluate 1) existing hosted web + always-on worker + managed DB; 2) cost-effective combined VM/container host + managed DB, if owner can maintain security/backups; 3) existing stack with dedicated worker only if required. Compare actual monthly provider quote, memory/CPU from R08, uptime and recovery, support/maintenance, egress/storage, commercial permissions, operational complexity. Choose simplest verified fit; no prepaid spend until approved. Avoid keepalive tricks as a substitute for a production service.
