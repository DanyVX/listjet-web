# Verification, acceptance tests and performance protocol

All acceptance checks are initially UNVERIFIED unless baseline CI is explicitly stated. Do not confuse offline tests with actual eBay/Paddle/production success. Execute reproducibly and record environment, SHA pair, migration checksum, fixture version, date, commands/exit codes, test count, metrics, and redacted evidence/PR link. Do not include supplier proprietary assets, customer data, secrets, tokens or payment details in public Git. No actual marketplace publication, live charge, destructive production action or large external load without appropriate approval.

## 1. Testing ladder
1. Static/type/syntax/linters, dependency and secret checks; existing web: npm ci && npm test && npx tsc --noEmit && npm run build; API: pip install -r requirements-dev.txt, python -m pytest tests/ -q, python -m compileall -q server.py core/.
2. Unit fixtures: pricing, confidence, deterministic title/description, format, source authorization, validation, contract/error mapping. No network/secret dependence.
3. Cross-repo contract and DB integration: disposable database with versioned migrations, real auth/RLS roles, synthetic eBay/Paddle events/HTTP response stubs and storage faults. Assert DB invariants, not just mock function calls.
4. Browser E2E on staging: signed-in actual accounts, network impairment/reload/store switch, paid entitlements simulated in sandbox, real DB/export artifact download; assert server-side outcomes. Device/browser scope at least desktop Chromium and mobile viewport; keyboard/accessibility.
5. Controlled authorized eBay live test (or approved staging sandbox data first): capped call budget, eligible approved data, verify Seller Hub test/upload results in a sandbox or owner-approved safe workflow. Never list real products as a surprise.
6. Actual authorized live transaction/pilot and production smoke only after G3; compare real receipts/entitlement privately, support/rollback ready. Claims about revenue or accepted uploads only from actual results.
7. Continuous regression CI (no live external actions on PR); scheduled staging smoke with safe fixtures only if explicitly configured. Report missing environment or test skipped, not green.

## 2. Matrix (minimum)
| ID | Scenario | Pass condition |
|---|---|---|
| QA-01 | Fresh DB and legacy upgrade, empty/new/existing user, migration retry | Correct schema/RPC/RLS/storage; old users/dedupe preserved; partial migration readiness fails safely; no data loss. |
| QA-02 | Submit invalid IDs/missing settings/oversize, duplicate clicks, same idempotency key, one store and multiple stores/users | Invalid rejected prior to reservation; granted within cap; same logical request single job; only one active per store across workers; cross-user 404/403. |
| QA-03 | Crash at reserve/insert/claim/progress/finish/settle, network lost after transaction commits, retry settlement twice | No orphan/duplicate job/charge, ledger conserved; terminal charge+released=reserved, outstanding holds = unsettled jobs, releases tied to cycle; reconciliation detects/repairs. |
| QA-04 | Worker killed at 20%, timeout, deploy, stale heartbeat, lease reassignment, old worker returns | Bounded recovery/cancel/fail, fence stale writes, one final result, accurate error and allowance; no silent loss. |
| QA-05 | Cancel queued vs running vs concurrent completion; progress updates + long quiet period | Cancel flag never erased; correct single terminal transition, prompt visible status, deterministic settlement; retry returns same state. |
| QA-06 | eBay 401/token expiry, 429, 5xx, request timeout/missing category/page, invalid response, insufficient matches | Bounded retry/backoff, quota-aware fail closed, useful error, no phantom products; skipped vs rejected vs failure counts distinct. |
| QA-07 | Optional AI disabled, timeout, invalid JSON, 429, all providers down | Deterministic factual fallback; no invented specs/safety/compatibility, pricing and validation unchanged. |
| QA-08 | Pricing fixed examples, multiplier/manual/formula, fee/ad rate/shipping/rounding/below minimum/negative/NaN/FX and US/UK | Deterministic exact expected fixtures, correct currency and fee source, below-minimum no invalid export, prices align preview/export. |
| QA-09 | Titles/details/photos/category/condition/shipping/returns/compatibility; edited invalid title/quantity/price; unauthorized source/images | No invented fitment/specs, only rights-cleared data, correct constraints and validation; missing/critical validation blocks export server-side, warnings explicit. |
| QA-10 | Private export, large CSV/HTML, storage write failed/retry, expired link, foreign user, artifact revision after edit | Accurate upload-ready schema + tracking manifest, deterministic artifact, no public leak or duplicate refund; validated revision downloaded, retries safe, dangerous spreadsheet/HTML content mitigated. |
| QA-11 | Dedupe preview/rejected/exported/confirmed/legacy; cancel, retry, reconcile actual import, duplicate imports, wrong store/job | Preview/export not represented as actual upload; no duplicates or cross-tenant state; repeat import safe; confirmed IDs only from valid successful rows. |
| QA-12 | Auth signup/confirm/reset/login/logout, expired token, open redirect, user/store foreign reads, anon/service role/route attempts, RLS/policy RPC grants | Owned data only, secrets server-only, auth failures safe, no plan/quota edits from client, correct sign-in recovery. |
| QA-13 | Paddle signature tamper/replay, unknown price then valid config, DB failure after event claim, duplicate event, old event after newer cancellation, user missing, annual/monthly quantity, upgrade/downgrade/paused/past_due/refund, sandbox/live mismatch | Correct final plan/limits and provider state after retry, dedupe only applied events, fail/reconcile unmatched, no wrong cycle/reset/store access, no duplicated side effects; signed sandbox end-to-end. |
| QA-14 | User leaves, closes/reloads tab, switches store/user, loses localStorage, offline/expired token, polling cap, API delay | Job survives, correct owned server state resumes, progress/status honest; recovery/refetch does not rerun or reserve quota. |
| QA-15 | Inventory edit/import, locked fields, partial upload result, history/export recovery, US/UK store | Correct locked columns, only valid editable fields, retry missing results safely, per-store currency/category/site, not out-of-scope claims. |
| QA-16 | Status worker unconfigured/down/healthy idle/busy >60s, DB unavailable, full queue, stale jobs | Readiness truth, heartbeat/reaper independent; no leak; existing jobs safe, reject/queue honestly; alerts fire/clear. |
| QA-17 | Dependency/security checks, oversized malformed requests, HTML/CSV injection, rate limit multi-instance, access tokens/logs, public endpoints | No unresolved critical/high launch-facing vulnerability, no PII/secret leakage, safe bounded handling, documented remediations and deferrals. |
| QA-18 | Backup/restore, deploy paired revisions, old/new migration compatibility, rollback, reconcile held jobs/payments | Reproducible restore within agreed RPO/RTO, no data loss from bad rollback, no checkout until gate passes. |
| QA-19 | Accessibility, loading/error/empty distinction, keyboard, small viewport, pricing promises, first-run guidance, manual upload instructions | Complete core flow without dead ends, correct plan/day/batch limits, understandable failures/support, no misleading claims. |
| QA-20 | Staging end-to-end approved source → generate → edit → validate → CSV → authorized test upload + result; seller sandbox purchase/cancel | Actual valid generated artifact, acceptance row counts and known eBay rejection reasons; accurate paid plan adjustment. No live publication/payment without explicit owner authority. |

## 3. Performance: test the actual historical blocker (R08)
**Do not skip 201.** Test both explicit IDs and supplier search max_items at 10, 25, 50, 100, 200, 201, 500; use synthetic deterministic eligible products first, record skipped/rejected items separately. At 500 distinct eligible approved items, generation should yield 500 valid rows (unless documented product-specific reason; supplier exhaustion isn't throughput failure). Assert no duplication, exact row/manifest counts, no unexplained missing data and correct allowance. For search verify pagination/filtering. For explicit IDs verify cap + one rejected request over cap with no debit. Test cold and warm behavior, AI off then optional AI on with simulated slow/error responses. Fixture tests repeat each size at least 3x; real tests limited to approved API budget, record exact number, avoid repeated waste. If upstream cannot provide 500 eligible rights-cleared items, gate remains unverified rather than fabricate results.

| Scenario | Repeats / metrics | Provisional launch target (owner validates after evidence) |
|---|---|---|
| Single 25 | 3 fixture repeats + authorized real smoke | every run correct, no stuck jobs, p95 enqueue ≤2s warm (or document revised SLO) |
| Single 200 / 201 | 3 fixture repeats + approved real sample | complete reliably with validated artifact; no former HTTP ceiling; no timeout/OOM |
| Single 500 | ≥3 fixture repeats + ≥1 authorized real 500 eligible run | complete under configured job timeout with safety margin; initial target ≤20 min run time, do not market until proven |
| 3 distinct customers (500 each) | 3 fixture rounds, controlled real only within approved limits | all jobs settle, fairness with bounded queue wait; goal oldest queued ≤10min under expected pilot workload or document admission limit and revised threshold |
| Same store simultaneous submit | repeat ≥10 with race | one active job at most; no lost quota or duplicate charge |
| Restart mid-run / upstream 429/timeout | inject at several stages | bounded recovery and accurate status, no duplicated final/settlement, safe budget; no network retry storm |
| Large output/slow polling | fixture 1/5/10/20MB, poll frequently | no pipe deadlock, compact progress (<64 KiB proposed), artifacts not repeatedly returned; peak RSS <80% chosen host's RAM and no OOM |

Time targets are engineering proposals, not claims or guarantees. If results differ, investigate and make explicit owner-approved adjustments to advertised caps, admission control, performance SLO or hosting. Do not lower 500-item goal silently; if viable only with different commercial limits, record decision and re-test. Do not increase worker/fetch concurrency without measured headroom and approved API limits.

### Required measurements and report
- SHA pair, migration state, dataset generator seed/fixture ID (non-private), input/eligible/success/skip/reject counts, run mode and chosen host/env, start/finish, queue wait, p50/p95 latency with sample size (small-n descriptive only), retries, 429s, API quota including retry calls, CPU peak/mean, RSS high water, memory/CPU limit, time in search/detail/build/AI/validate/storage, output/poll bytes, storage/egress, settlement and error counts.
- Compare before vs after on same fixture; distinguish actual measured upstream calls from estimates and cost projections. Use a controlled load harness or unit/integration runner; no real load on shared provider without budget/permission.
- Proposed admission: global concurrency start 1, gradually raise after tests, per-store active 1, bounded per-user pending, queue age and projected upstream call budget. Expose capacity feedback and fail gracefully, not invisible backlog.

## 4. Gate report template
```text
Task / gate:
Environment:
Web SHA / API SHA / schema migration version:
Test commands and exit codes / CI URLs:
Fixture / real data authorization status:
Expected vs actual counts, timing, resource usage:
Failed / skipped checks and why:
Security, payment, data/rights and cost checks:
Rollback / paired deployments:
Outcome: VERIFIED | PARTIAL | BLOCKED | FAILED
Next task and owner action if truly needed:
```
Persist sanitized summaries in PROGRESS.md and PRs. Keep private evidence in approved private storage with reference. No fabricated passes, no marking a gate green because CI alone passed.
