import { supportMailto } from "@/lib/site";

export type PlanId = "none" | "starter" | "professional" | "business";

// "none" is the Free tier: every account without a paid subscription
// (including brand-new signups and canceled subscriptions) gets the free
// allowance — no DB or webhook changes needed.
export const PLAN_LIMITS: Record<PlanId, number> = {
  none: 25,
  starter: 600,
  professional: 1600,
  business: 3000,
};

// PAID daily caps mirror the monthly allowance so the per-day throttle never
// truncates a run below what the plan grants — a Business user can put all
// 3,000 of their monthly listings through in a single day / large run.
// The monthly limit above is still the real ceiling.
//
// Free is deliberately throttled BELOW its monthly allowance (10/day against
// 25/month). Every generation spends from the eBay API keyset quota that all
// customers share, so a burst of throwaway free signups can drain the pool
// that paying customers depend on. Spreading the free allowance over at
// least three days makes that far less rewarding without affecting anyone
// evaluating the product honestly.
export const PLAN_DAILY_LIMITS: Record<PlanId, number> = {
  none: 10,
  starter: 600,
  professional: 1600,
  business: 3000,
};

export const PLAN_INFO: Record<
  PlanId,
  { name: string; price: number; listings: number; daily: number }
> = {
  none: { name: "Free", price: 0, listings: 25, daily: 10 },
  starter: { name: "Starter", price: 19, listings: 600, daily: 600 },
  professional: { name: "Professional", price: 49, listings: 1600, daily: 1600 },
  business: { name: "Business", price: 99, listings: 3000, daily: 3000 },
};

/*
 * Annual pricing. Two months free — the standard SaaS discount, and the
 * one customers already expect, so it needs no explaining.
 *
 * Displayed as the equivalent monthly rate (annual / 12) rather than the
 * yearly total, because that's the number people compare across tools.
 * The yearly total is shown alongside it so nobody is surprised at
 * checkout by a single large charge.
 *
 * These are display values only. What a customer is actually charged is
 * whatever the Paddle price says — see NEXT_PUBLIC_PADDLE_PRICE_*_ANNUAL.
 * Keep the two in step: if they disagree, Paddle wins and the page lies.
 */
export const ANNUAL_MONTHS_CHARGED = 10;

export function annualTotal(monthlyPrice: number): number {
  return monthlyPrice * ANNUAL_MONTHS_CHARGED;
}

/** Equivalent monthly rate when paying annually, rounded to whole units. */
export function annualPerMonth(monthlyPrice: number): number {
  return Math.round((monthlyPrice * ANNUAL_MONTHS_CHARGED) / 12);
}

// Enterprise is contact-only — custom limits, no self-serve checkout.
export const ENTERPRISE = {
  name: "Enterprise",
  priceLabel: "$249+",
  contact: supportMailto("ListJet Enterprise"),
};
