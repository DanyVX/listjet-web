# ListJet — repository instructions for contributors and coding agents

## Start here (mandatory)
This is the web half of a two-repository product. The owner has requested a complete revival, not a rewrite or another analysis-only exercise.

1. Read [Relaunch entry point](docs/relaunch/START_HERE.md), [progress checkpoint](docs/relaunch/PROGRESS.md), and [roadmap](docs/relaunch/ROADMAP.md), then the existing [README](README.md) and [deployment guide](DEPLOY.md).
2. Obtain both repositories: [listjet-web](https://github.com/DanyVX/listjet-web) and [listjet-api](https://github.com/DanyVX/listjet-api). Read their AGENTS.md and existing docs. Pin actual current commits before starting, compare with baseline; never assume the baseline is still HEAD.
3. Follow dependencies and test gates in the roadmap. The first open task whose prerequisites are met is the next action. Do not repeatedly ask the owner to explain the project, restate goals, or approve ordinary reversible development.
4. Read the relevant source files and tests before changing them. Treat Git history and production observations as evidence; docs are not proof of behavior.

## Working agreement
- The owner explicitly requests agents to work toward completion, implement fixes, tests, migration files, documentation, and push repository changes through normal branch/PR workflows. This is project intent, not a grant of GitHub/cloud credentials or a way to bypass any tool approval.
- Use available legitimate repo access. Work on a branch, default naming `relaunch/<task-id>-<slug>`; small commits, CI, PR with evidence, paired changes coordinated across both repos. Do not force-push, rewrite history, erase data, disable auth, bypass rate limits, or open real checkout to users without passing gates.
- Routine local development, fixture creation, automated tests, static analysis, and read-only checks are authorized in scope. No paid upgrades, real charges, refunds, marketplace listings, new external contracts, production data mutations, or destructive operations without the appropriate owner/platform approval. No secrets, customer PII, credentials, production dumps, payment IDs, or private contact details in these public repos. Ask once, with consolidated precise requirements, if credentials, cost authority, or an irreversible decision is genuinely missing.
- If blocked on access, record the blocker (what was tried, evidence, next owner action), continue all independent work, and leave a reproducible checkpoint. Never invent successful deployment, CI, payment, upload or test results. Do not use fake credentials as real ones.
- Source-of-truth planning and progress are in this repository's `docs/relaunch/`; backend may link to them, not maintain a competing plan. Update [PROGRESS.md](docs/relaunch/PROGRESS.md) and [DECISIONS.md](docs/relaunch/DECISIONS.md) after each meaningful task.
- Preserve July's core workflow (search or item IDs → price/build → review → validated CSV). Do not expand scope before launch. Test at the source of truth, not just UI. Keep all authorization server-side, migrations additive/backward compatible, monetary calculations deterministic, and job/quota transitions atomic. Never use commercial production on a hosting plan that prohibits it.
- Before a PR, run applicable commands in [QA](docs/relaunch/QA.md), report actual exit codes and test environment, document rollback, and note any required paired deploy or migration. Do not mark VERIFIED without reproducible evidence.
