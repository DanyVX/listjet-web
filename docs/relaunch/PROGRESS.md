# Relaunch progress — canonical checkpoint

Last updated: 2026-12-29 (planning baseline). Keep this file updated in every meaningful PR/session. This is a public repository: use sanitized evidence only, no secrets or private financial/customer details.

## Next action
**R00 then R01 and R02/R03 in parallel where available.** Read both repos' AGENTS.md, verify main/CI vs baseline, set up test environment and reproduce core issues. Do not write production data or subscribe to services. If unable to clone, use GitHub connector and CI, document local limitations. If infra access is missing, continue local fixtures, DB migration design and money path regression tests; consolidate any necessary owner permissions instead of asking repetitive questions.

## Status semantics
NOT_STARTED = not executed; IN_PROGRESS = actively worked; BLOCKED = specific external dependency; PARTIAL = evidence exists but gate incomplete; VERIFIED = acceptance checks run and evidence recorded; FAILED = regression/test fails. Plan publication is NOT product completion.

| ID | Status | Evidence / next step |
|---|---|---|
| R00 | PARTIAL | Initial history/static source reviewed; baseline SHAs and successful CI in PROJECT_CONTEXT. Refresh actual refs and dev environment after handoff. |
| R01 | NOT_STARTED | Need genuine local/staging reproduction; baseline CI passes only. Create deterministic fixtures/tests. |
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
- G2 >200 blocker and valid 500 batch: NOT_STARTED (fix exists in code, real evidence missing).
- G3 sellable staging: NOT_STARTED.
- G4 paid pilot: NOT_STARTED.
- G5 public launch: NOT_STARTED.

## Initial blockers/unknowns
- Existing real service plans/access/account states unknown. A prior local clone hit certificate-chain error; do not bypass TLS; GitHub source access works. Full test suite not independently run during audit; CI baseline passed. Use authorized environment/connector.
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

## Session checkpoint template (append & update corresponding task)
- Date / task / status / branch / PR / commit SHA pair
- What changed and why / affected source paths / migrations
- Actual test commands and redacted results (link CI/staging evidence); what is still untested
- Gates completed, remaining defects, risks, rollback and compatible deploy order
- Blocker (if any), precise missing access/approval and independent work possible
- One clear next action. Never mark verified based on code existence or assertions alone.
