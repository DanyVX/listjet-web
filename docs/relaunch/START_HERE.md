# ListJet relaunch — start here

**Program baseline:** 2026-12-29. **Objective:** restore the previously tested ListJet workflow, verify the 200+ listing blocker is actually solved, and safely relaunch a paid product. Do not rebuild the product merely because it has been idle.

## Current owner instruction — planning freeze
Implementation is paused pending the owner's explicit go-ahead. The Oracle-first proposal, permission-gated Playwright provider and two-agent work allocation are on web PR [#51](https://github.com/DanyVX/listjet-web/pull/51). This is not approval to provision infrastructure, scrape any website, spend or deploy. When starting, read [TWO_AGENT_EXECUTION.md](TWO_AGENT_EXECUTION.md) first for ownership and synchronization and [PLAYWRIGHT_PROVIDER_PLAN.md](PLAYWRIGHT_PROVIDER_PLAN.md) for the source contract and security boundaries. Read [ORACLE_AND_API_CAPACITY_PLAN.md](ORACLE_AND_API_CAPACITY_PLAN.md) for hosting and eBay quota decisions. See [FREE_HOSTING_COMPARISON.md](FREE_HOSTING_COMPARISON.md) and [AWS_FEASIBILITY.md](AWS_FEASIBILITY.md) for evidence and fallback candidates. Main may lag pending documentation PRs; inspect #50 and #51 before execution.

## Read in order
1. [PROGRESS.md](PROGRESS.md) — live checkpoint, current task and handoff rule.
2. [PROJECT_CONTEXT.md](PROJECT_CONTEXT.md) — product, history, architecture, baseline and current capabilities.
3. [TECHNICAL_AUDIT.md](TECHNICAL_AUDIT.md) — evidence-backed defects; prioritize correctness over redesign.
4. [ROADMAP.md](ROADMAP.md) — dependency-ordered implementation and exact gates.
5. [OPERATIONS.md](OPERATIONS.md) — infrastructure/subscription recovery, environment, database, deployment, fallback/incident procedures.
6. [QA.md](QA.md) — required tests, benchmarks and acceptance matrix.
7. [COMMERCIAL.md](COMMERCIAL.md) — approved-source positioning, costs, plans, customer onboarding, launch gates.
8. [DECISIONS.md](DECISIONS.md) — decision register, unresolved assumptions and change control.

**Web:** https://github.com/DanyVX/listjet-web  
**API:** https://github.com/DanyVX/listjet-api

## First session instructions
- Read both AGENTS.md files, both READMEs, and DEPLOY.md/SETUP.md.
- Fetch actual main SHA, branches, recent CI and PR status, inspect baseline drift. Do not discard pending changes.
- Open the first unclosed task in PROGRESS.md. Start with R00–R03 readiness: environment, restore/inspect existing infra, disposable local/staging verified baseline. If cloud access is missing, continue source fixes, mocks and local validation; do NOT wait idly.
- Create a task-scoped branch. Preserve both repositories' compatible revisions, document SQL migration dependency and evidence. Use tests before and after changes.
- End every session by writing task status, commits/PRs, exact evidence, unresolved blockers, and a next action.

## Definition of success
A functioning authorized-inventory listing generator, with a real reproducible signup → generation → review → CSV flow; validated 500 eligible item batch; bounded simultaneous customers; billing and quota correctly reconciled during failures; restored accounts and compliant hosting; actual controlled paid pilot and documented incident/support/rollback procedure. No claim of guaranteed sales. Public launch is a distinct owner-authorized gate after technical and policy checks.

## What this documentation is not
It is a plan and baseline audit, not evidence that live infrastructure is working. GitHub CI passed at baseline; no post-July real large batch was verified in this review. Numeric performance targets and launch scope are provisional engineering decisions, not advertised promises, until measured. Cloud account ownership, permissions, subscriptions, API production rights and actual budget must be checked. These repos are public; keep sensitive evidence in an authorized private system and put only redacted summaries or private reference identifiers here.
