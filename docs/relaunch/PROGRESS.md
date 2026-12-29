# Relaunch progress — canonical checkpoint

Last updated: 2026-12-29 (execution checkpoint 1). Keep this file updated in every meaningful PR/session. This is a public repository: use sanitized evidence only, no secrets or private financial/customer details.

## Next action
**R01: verify API PR #31 CI, then test the actual asynchronous worker/job transport; R02/R03 remain parallel independent tasks.** Reuse existing paired reliability drafts API #30 and web #49 rather than duplicating them. Test delay, failures, cancellation, restart, quota settlement and real search pagination using offline fixtures; review paired migration and staging order. Do not deploy, spend or call live providers without appropriate access and approval.

## Status semantics
NOT_STARTED = not executed; IN_PROGRESS = actively worked; BLOCKED = specific external dependency; PARTIAL = evidence exists but gate incomplete; VERIFIED = acceptance checks run and evidence recorded; FAILED = regression/test fails. Plan publication is NOT product completion.

| ID | Status | Evidence / next step |
|---|---|---|
| R00 | PARTIAL | Both current main refs and CI refreshed; Python baseline 59 passed locally. Direct Git clone TLS failure; API source retrieved at pinned SHA through connector. Local web suite and staging remain unverified. |
| R01 | PARTIAL | [API PR #31](https://github.com/DanyVX/listjet-api/pull/31): 8 offline CLI cases (25/200/201/500 × IDs/search); 67 total passed after fixing the fixture's threaded call counter. Worker/HTTP/DB/live tests outstanding. |
| R02 | NOT_STARTED | Live Vercel, Render, Supabase, Paddle, eBay credentials/access/subscriptions unverified. Inventory before renewals. |
| R03 | NOT_STARTED | Official docs reviewed; actual approval/source rights/provider scope not yet verified. |
| R04 | NOT_STARTED | Atomic enqueue/migrations/request scope. |
| R05 | NOT_STARTED | Job quota/settlement/state/cancellation correctness. |
| R06 | NOT_STARTED | Worker scheduling/leases/health/readiness. |
| R07 | NOT_STARTED | Compact results/private artifacts/validated export/dedupe. |
| R08 | NOT_STARTED | Resolve historical >200 issue with real 500 evidence. |
| R09 | NOT_STARTED | Cross-repo contract and security regression. |
| R10 | NOT_STARTED | Payment transaction/retry/reconciliation/sandbox tests. |
| R11 | NOT_STARTED | Sign-in/recovery/preview/edit/export end-to-end. |
| R12 | NOT_STARTED | Product positioning, supported scope, pricing/cost review. |
| R13 | NOT_STARTED | Alerts/backup/support/incident drill. |
| R14 | NOT_STARTED | Staging deploy/hosting choice and budget. |
| R15 | NOT_STARTED | Production authorization, smoke/rollback safety. |
| R16 | NOT_STARTED | Paid pilot outcomes. |
| R17 | NOT_STARTED | Owner go/no-go/public launch/first five customers. |
| R18 | DEFERRED | Future enhancements only after launch. |

## Gates
- G0 baseline: PARTIAL (GitHub baseline confirmed; dev/staging/infra unknown).
- G1 correctness: NOT_STARTED.
- G2 >200 blocker and valid 500 batch: PARTIAL (500 synthetic eligible items pass actual core; no live or worker/transport evidence).
- G3 sellable staging: NOT_STARTED.
- G4 paid pilot: NOT_STARTED.
- G5 public launch: NOT_STARTED.

## Initial blockers/unknowns
- Existing real service plans/access/account states unknown. A prior local clone hit certificate-chain error; do not bypass TLS; GitHub source access works. API suite independently run at checkpoint 1; web local suite still outstanding; CI baseline passed. Use authorized environment/connector.
- Actual production eBay API/data rights, call limits and upstream test budget unverified.
- Existing paying customers, Paddle account eligibility/live price mapping, actual transaction status and production DB migration state unknown.
- Hosting budget, initial marketplace/catalog segment, RPO/RTO, acceptable performance target and launch authority outstanding. Owner need not restate project; ask only for material decisions/access required, batch requests and continue independent work meanwhile.
- Live public site/status endpoint could not be verified via earlier web retrieval; not proof of outage.

## Evidence log
| Date | Evidence | Result |
|---|---|---|
| 2026-12-29 | Web code baseline e36813583a243374083b2ea6239097e469c38ae5; [CI](https://github.com/DanyVX/listjet-web/actions/runs/47275614396) | GitHub success; not live test |
| 2026-12-29 | API code baseline 427c275aab23594e39cedec518eb1b8ebf29f53f; [CI](https://github.com/DanyVX/listjet-api/actions/runs/46174150296) | GitHub success; not live test |
| 2026-12-29 | July/November/December PRs in PROJECT_CONTEXT and TECHNICAL_AUDIT | Implementation history and static findings, no new fixes claimed |
| 2026-12-29 | Relaunch documentation baseline | Owner requested GitHub handoff; no product code/deployment/payment changes in this planning pass |

## Execution checkpoint 1 — 2026-12-29

- Main refs at session start: web `be231353517feb919eed3f7c2e1167a60446f180` ([CI success](https://github.com/DanyVX/listjet-web/actions/runs/52493339652)); API `3f5b4372d8f59951bdda87ae3b55a49b425f93cd` ([CI success](https://github.com/DanyVX/listjet-api/actions/runs/52493408911)). Direct clone TLS certificate failure; do not bypass. Retrieved all 41 API source files through GitHub connector, used Python 3.12.16. Web tests not independently rerun.
- Existing open paired drafts: [API #30](https://github.com/DanyVX/listjet-api/pull/30) (head `fe2d00642cce9af978e34d50dd7cd2aa1892389a`) and [web #49](https://github.com/DanyVX/listjet-web/pull/49) (head `bb6881708818d18a9066254281535365f842e207`). Durably separates cancel flag from progress and improves release handling; not merged or live verified. Review migration coordination, polling while worker is quiet, and automated reconciliation (still missing). Do not discard this work.
- New API branch `relaunch/r01-offline-batch-fixtures`, [PR #31](https://github.com/DanyVX/listjet-api/pull/31), corrected head `b4b3688706391f269b17aca7f9284815c50db2ef`. File `tests/test_batch_pipeline.py`: fixture subprocess isolates CLI and config, blocks network, replaces supplier search/details and AI, disables live dedupe DB. Real build/pricing/validation/CSV code and events. 25, 200, 201, 500 eligible listings each in IDs and search modes; asserts exact ID/order, unique SKUs, $20 price on $10 input, zero critical validation errors, both CSV row counts, progress/complete events.
- Commands: `python -m pytest tests/ -q` baseline **59 passed**, new tests alone **8 passed**; initial combined suite had one fixture mock-call-counter race; corrected with lock-protected ID collection and reran **67 passed, 7 deprecation warnings in 14.58s** (exit 0). `python -m compileall -q server.py core/` exit 0. GitHub CI for corrected head pending at checkpoint. No production modifications or subscriptions; rollback test-only commits.
- Interpretation: core build/CSV serialization does not have an inherent 200-item cap for these fixtures. No proof of live supplier pagination, quota, persistence, concurrent customers, network timing, worker or web behavior; do not mark R08 or G2 verified.
- Next: (1) review CI/pr; (2) exercise actual worker and HTTP job lifecycle including slow tasks, interrupted/reclaimed lease, cancellation, duplicates, quota settle/release and export integrity using fake upstream + DB integration; (3) compare current web/worker contracts and extend paired drafts as appropriate; (4) obtain legitimate provider access and inventory R02/R03, then stage real 500 run under approved quotas.

## Session checkpoint template (append & update corresponding task)
- Date / task / status / branch / PR / commit SHA pair
- What changed and why / affected source paths / migrations
- Actual test commands and redacted results (link CI/staging evidence); what is still untested
- Gates completed, remaining defects, risks, rollback and compatible deploy order
- Blocker (if any), precise missing access/approval and independent work possible
- One clear next action. Never mark verified based on code existence or assertions alone.
