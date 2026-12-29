# Decision register and guardrails

Decisions below are recommendations for execution and scope recorded 2026-12-29. Accepted project intent: revive existing ListJet and publish autonomous Git-based handoff. Commercial choices and quantified targets remain provisional until verified/owner-approved. Use ADR entries for material changes; do not continually reopen settled choices without evidence.

| ID | Decision / rationale | Status |
|---|---|---|
| D01 | Preserve current Python + Next.js + Supabase architecture; reuse tested core rather than a rewrite. Queue already implemented. Evaluate replacement only against measured bottleneck and cost. | Recommended default |
| D02 | Canonical plan/progress in listjet-web docs/relaunch; backend AGENTS/README point there. Both repos use small task branches and paired changes. | Adopted for documentation |
| D03 | Durable DB job/lease/settlement as authority; avoid duplicative infrastructure unless tests justify. No HTTP request dependency for queue path. | Recommended |
| D04 | Default 500 eligible item target plus 3 simultaneous distinct customers in fixture tests, actual real authorized 500 run; performance targets in QA are provisional, never promised until tested. | Proposed, validate R08 |
| D05 | Prioritize source rights/approval, no marketplace-to-marketplace fulfillment offer; authorized inventory/catalog fallback if eBay Browse use not approved. | Mandatory launch gate |
| D06 | No public paid launch until exact webhook/entitlement and allowance correctness, authorized payment and compliant hosting, backup/restore, actual accepted upload evidence. | Mandatory launch gate |
| D07 | Keep code prices as historical baseline, choose pilot tier after cost measurement; no silent changes to existing paid commitments; owner approval actual plan/prices. | Pending R12 |
| D08 | Keep spending minimal; approved always-on commercial deployment, do not renew every subscription by default, no paid upgrade without approved amount. | Pending provider inventory / R14 |
| D09 | Feature scope core source/price/review/export, account/billing and recovery; direct upload/new marketplaces/AI autonomy not needed before launch. Hide unverified advertised features. | Recommended |
| D10 | Local/staging tests and routine reversible implementation do not require repeated owner context; future agents use repo docs. Actual tool permissions, provider access, production mutations, payments, spending, external terms and destructive changes still require legitimate authorization. | Adopted |
| D11 | Existing repos are public. No real secrets, PII, account IDs, payment details, supplier protected media or private operational logs in Git. Keep sanitized evidence. | Mandatory |
| D12 | First paid pilot 3–5 sellers, then aim for 5 satisfied paying customers; no revenue guarantee; metrics are goals, not facts. | Proposed |

| D14 | Oracle A1 is preferred initial staging candidate, subject to actual eligibility, permitted commercial use, capacity, ARM64 tests, resource benchmarks and fallback restore. No provisioning or spend authorized. | Proposed, R14 |
| D15 | Optional Playwright provider via source-neutral contract for explicitly permitted suppliers; default OFF, no eBay browser fallback for API quota/rejection; synthetic fixture development only until source approval. Catalog-first launch independent of browser. | Proposed, R03/R08 |
| D16 | Two agents with exclusive API vs web/schema ownership, frozen cross-repo contract, paired PRs, canonical checkpoint maintained by Agent B. Owner explicitly requested planning before execution; pause implementation pending go-ahead. | Owner direction, planning only |

## Owner decision requests (not a request to stop all work)
Only ask if unavailable from authorized context. Collect as one short list with options, consequences, and safe work that continues meanwhile: infrastructure access (secure invitation, not plaintext key); eBay approval/source rights and supported pilot segment; actual recurring spending limit and provider choice after benchmark; approved commercial tier and real checkout/pilot/release authority. No repeated generic "what is ListJet" or "may I fix code" questions.

## Future ADR format
Date, task, decision owner/status, problem & evidence, alternatives and cost/risk, chosen option, acceptance criteria, rollback, follow-up. Record changes in roadmap, progress, relevant source docs and paired PR. Keep private evidence outside public Git.
