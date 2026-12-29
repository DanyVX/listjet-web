# Commercial relaunch — what we sell, how we deliver it

## Customer & product positioning
A narrow initial offer: **bulk listing CSV preparation and review for eBay sellers with owned inventory or authorized wholesale/catalog data**. Ideal buyer repeatedly prepares 100+ listings, values trustworthy pricing and dedupe, has rights to data/media, and understands manual Seller Hub upload. Start with 3–5 consenting sellers in one verified marketplace/category segment (owner decision; automotive/general and US/UK code exist but do not promise both unless proven). Demonstrate a valid output, not number of features.

Current product borrows public eBay supplier listings. eBay's official dropshipping policy permits owned inventory/wholesale agreements, not listing then buying from another retailer/marketplace that ships to the end customer. eBay's image/text policy requires accurate, rights-cleared content (third-party content needs appropriate permission). Browse API production access is restricted by its program requirements and its license defines permitted use/retention. Thus official API access alone does not establish rights to republish other sellers' descriptions or photos, or approve ListJet's current use case. Confirm applicability with eBay/appropriate qualified advice; no legal conclusion from this plan.

### Compliance gate R03/R12
- Inventory and document every upstream data flow: eBay search/details/category/media, user-supplied catalog, pricing, AI processing, storage, export, tracking, retention, deletion and logs. Confirm application approval/use scope/terms; verify approved actual quota and provider requirements. Do not publish private proof.
- Obtain approved data and images/content rights (owner/user attest, appropriate documented supplier permission, rights review/validation; allow own inventory/catalog input). Don't blindly re-use supplier imagery or manufacture specifications, condition, brand, fitment, price, location or availability. Treat generated titles/descriptions as drafts grounded in actual attributes.
- Restrict launch to supported authorized source use. If Browse-driven listing preparation is not approved, gate/disable that source path until clarified and prioritize user-owned/authorized supplier CSV import, reusing core pricing and export validation. Separate discovery from fulfillment; do not market or facilitate prohibited marketplace-to-marketplace dropshipping or rate-limit workarounds. Make source limitations and manual seller responsibilities clear.
- Review privacy, security, data minimization, retention/deletion and service notices, processor terms, supplier data and AI policy; verify Paddle account approval, supported business/region, currency/tax/refund policies and contract terms with providers and qualified advice as needed. No public sale until these are settled.
- Verify actual eBay Seller Hub CSV formats for US/UK as sold; actual accepted test rows with consent, not merely local validation. Clearly distinguish preview, file prepared and actual Seller Hub accepted listings. Inventory/stock sync and direct platform actions are not part of launch promises unless verified.
- Sources checked 2026-12-29 (recheck before launching):
  - eBay [dropshipping guidance](https://www.ebay.com/help/selling/listings/creating-managing-listings/drop-shipping?id=4176)
  - eBay [images, videos and text policy](https://www.ebay.com/help/images-text-policy/listing-policies/images-videos-text-policy?id=4240)
  - eBay [API license agreement](https://developer.ebay.com/develop/api-license-agreement)
  - eBay [Browse overview and production approval](https://developer.ebay.com/api-docs/buy/browse/basics/overview.html)
  - eBay [API call limits and Growth Check](https://developer.ebay.com/develop/api/buy/api_call_limits)
  - Paddle [webhook behavior and ordering](https://developer.paddle.com/webhooks/about/how-webhooks-work/)
  - Hosting [Vercel terms](https://vercel.com/legal/terms), [Render free limits](https://render.com/docs/free), [Supabase production checklist](https://supabase.com/docs/guides/deployment/going-into-prod).

## Plan inventory — code baseline, NOT a new price commitment
| Tier | USD/month displayed | Monthly listings | Daily cap |
|---|---:|---:|---:|
| Free | 0 | 25 | 10 |
| Starter | 19 | 600 | 600 |
| Professional | 49 | 1600 | 1600 |
| Business | 99 | 3000 | 3000 |

Annual code charges ten months' equivalent for year access; price IDs must match current Paddle catalog and chosen billing period. Extra stores multiply entitlement and price under current design. Enterprise contact-only. Verify real plans/entitlements before any live change, preserve obligations to existing customers if any. No proof of current accounts, collected payments, provider eligibility, or actual capacity. Treat these numbers as historical defaults, owner to decide final offering after measured R08. Start with a single paid pilot tier or current Starter if financially viable, plus controlled free demo; hide higher volume claims until capacity proven. Do not silently change existing paid commitments or limit users after selling.

### Unit economics (fill with measured data, no made-up fees)
Inputs per month:
- H = approved fixed commercial web/worker/db/domain/email/monitoring total; record provider quote, tax, renewal, backup/storage, usage and OOM risk. Render published entry/compute examples can change; quote actual bill at decision.
- N_i customers on plan i; P_i actual net price before processor fees, refunds and taxes (avoid counting taxes collected for remittance as revenue); d_i measured/expected monthly successful rows per customer, include full entitlement worst case.
- c = variable cost per successful row including eBay API attempts, compute seconds, optional AI, storage, bandwidth and retries; c must include failed/skipped workload cost too (or separately account). Measure paid/provider cost per unit, no assumption that AI or eBay remains free.
- F_i = processor and transaction charges/refund reserve per customer at observed order mix; S_i = support cost (time × internal hourly estimate).
- Revenue = sum(N_i × P_i). Contribution = sum(N_i × (P_i − F_i − S_i − d_i × c)) − H. At target single-tier contribution per customer m > 0, break-even customers = ceil(H/m). Model best/base/downside incl. full plan allowance, heavy users, 429 retries, renewal, refunds and idle hosting. If m <= 0, reprice/change allowance or reduce cost before sale.
- Capacity: daily approved Browse calls B, estimated actual calls per row k (search/pages/details/retries/token where relevant), non-generation calls O, reserve headroom h (proposed 20%). safe successful rows/day ≤ floor((B×(1−h)−O)/k), only if B and k verified and workload mix accounted. Also constrain by worker seconds/CPU/RSS, queue wait, store limits, daily max and concurrent job slots. Do not multiply quotas across arbitrary keysets: approved actual limits and application rules govern. Use Growth Check for legitimate higher limits.
- Proposed minimum pilot economic acceptance: positive contribution at intended plan usage, no unapproved recurring spend, peak expected utilization leaves 20% resource/API headroom, budget/cap alerts, owner accepts support effort. Prices and plan mapping match UI/API/Paddle.

Record forecast table (with verified source/date) before G3:
| Scenario | Paying accounts & mix | Actual rows & upstream calls | fixed + variable cost | net revenue | margin | bottleneck |
|---|---|---|---|---|---|---|
| Downside | TBD | TBD | TBD | TBD | TBD | TBD |
| Pilot | TBD | TBD | TBD | TBD | TBD | TBD |
| Full entitlement stress | TBD | TBD | TBD | TBD | TBD | TBD |

## Launch playbook
**Pre-pilot:** verified 500 eligible batch and capped concurrency; successful sandbox payment/entitlement, cancellation, rollback; real upload result only on authorized test; truthful marketing, clear supported marketplaces and limits, tested onboarding, privacy/terms/refund/support review, cost/stability approved. Keep checkout disabled until authorization.
**Pilot:** personally onboard 3–5 consenting sellers from owned-inventory/authorized-source segment. Demonstrate a sample with rights-cleared/fake data, help configure store and first small batch, review output and validate actual upload result, increase batch gradually. Collect opt-in feedback: time saved vs manual, error rate/accepted rows, inability to finish, duplicate/price issues, willingness to pay. Fix P0/P1 immediately, do not fabricate testimonials or pressure users. Only accept a real payment after owner-approved real-mode testing; no live charge as a surprise.
**Public:** after verified pilot and explicit release decision, start organic outreach to relevant seller communities (respect rules, no spam/scraped contacts), truthful demo/landing/docs and direct support. Do not automate outbound ads or spend without approval. Grow in controlled volume while observing queue and API headroom. Define truthful onboarding, subscription limits, support/refund expectations and change notifications before scaling.

### Funnel, support and feedback (private real data)
Track reached qualified sellers → signup → first valid preview → first CSV → confirmed upload → paid conversion → repeat batch/retention → cancellations/refunds. Record denominators, sample size and date; distinguish opted-in user evidence and hypothesis. Initial milestones: 3 successful pilot workflows, ≥1 consenting paying customer to show transaction/product value, then 5 satisfied paying customers. These are goals, not promised outcomes. Support key failures: no generation, incorrect pricing, export rejection, quota mismatch, payment entitlement, wrong store, API limit. Acknowledge critical support issue, pause unsafe operations, provide honest workaround and remediation timeframe; reconcile via operator. Define support owner and contact channel; no public emails or customer data in Git unless already approved public info.

## Public release go/no-go
Owner signs off on supported use and rights, eBay/API production permission, commercial hosting and budget, verified technical/QA gates, consistent price mappings and cancellation/refund policy, real pilot outcome and support ownership. Cases blocking launch include unsupported source rights, failed payment reconciliation, unverified 500 run, critical vulnerabilities, quota losses, wrong results, unavailable production worker, inability to restore data, unsupported advertised plan, and unapproved spend. Defer extra features, not these safeguards.
