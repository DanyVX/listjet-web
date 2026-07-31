import type { PlanId } from "./plans";

/**
 * Paddle price IDs → ListJet plans.
 * Fill these in .env.local after creating the three paid products
 * (Starter / Professional / Business) in the Paddle dashboard.
 * The Free tier needs no Paddle product, and Enterprise is contact-only.
 * Each Paddle price ID looks like: pri_01h1vjfevh5etwq3rb416a23h2
 */
export const PADDLE_PRICE_IDS: Record<Exclude<PlanId, "none">, string> = {
  starter: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER ?? "",
  professional: process.env.NEXT_PUBLIC_PADDLE_PRICE_PROFESSIONAL ?? "",
  business: process.env.NEXT_PUBLIC_PADDLE_PRICE_BUSINESS ?? "",
};

/**
 * Annual equivalents. Entirely optional — create the yearly prices in
 * Paddle and set these three env vars, and the annual/monthly toggle
 * appears on the pricing page. Leave them unset and the toggle stays
 * hidden and everything behaves exactly as it did before.
 *
 * Separate env vars rather than a single price ID with a billing-cycle
 * parameter because a Paddle price *is* the billing cycle — a yearly
 * subscription is a different price object, not the monthly one bought
 * differently.
 */
export const PADDLE_ANNUAL_PRICE_IDS: Record<Exclude<PlanId, "none">, string> = {
  starter: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER_ANNUAL ?? "",
  professional: process.env.NEXT_PUBLIC_PADDLE_PRICE_PROFESSIONAL_ANNUAL ?? "",
  business: process.env.NEXT_PUBLIC_PADDLE_PRICE_BUSINESS_ANNUAL ?? "",
};

export type BillingCycle = "monthly" | "annual";

/** True only when all three annual prices are configured. Partial
 *  configuration is treated as not configured — a toggle that silently
 *  drops one tier back to monthly pricing would overcharge someone. */
export const ANNUAL_AVAILABLE = Object.values(PADDLE_ANNUAL_PRICE_IDS).every((id) => !!id);

export function priceIdFor(plan: Exclude<PlanId, "none">, cycle: BillingCycle): string {
  return cycle === "annual" && ANNUAL_AVAILABLE
    ? PADDLE_ANNUAL_PRICE_IDS[plan]
    : PADDLE_PRICE_IDS[plan];
}

/**
 * Reverse lookup: Paddle price ID → plan id (used by the webhook).
 *
 * MUST cover annual prices too. The webhook returns 500 on an active
 * subscription whose price it can't map — correct behaviour, but it
 * means an annual purchase would fail entitlement entirely if this only
 * knew about the monthly IDs.
 */
export function planFromPriceId(priceId: string): Exclude<PlanId, "none"> | null {
  for (const table of [PADDLE_PRICE_IDS, PADDLE_ANNUAL_PRICE_IDS]) {
    for (const [plan, id] of Object.entries(table)) {
      if (id && id === priceId) return plan as Exclude<PlanId, "none">;
    }
  }
  return null;
}

export const PADDLE_ENV =
  (process.env.NEXT_PUBLIC_PADDLE_ENV === "production" ? "production" : "sandbox") as
    | "sandbox"
    | "production";

export const PADDLE_CLIENT_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "";

/**
 * Paddle Billing REST API host. Server-side routes (billing portal
 * sessions, transaction/invoice lookups, subscription cancellation) call
 * this host with `Authorization: Bearer ${process.env.PADDLE_API_KEY}`.
 * That key is read directly from `process.env` in each server route
 * (never exported from here) so it can never end up in a client bundle.
 */
export const PADDLE_API_HOST =
  process.env.NEXT_PUBLIC_PADDLE_ENV === "production"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";
