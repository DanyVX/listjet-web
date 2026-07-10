export type PlanId = "none" | "starter" | "professional" | "business";

// "none" is the Free tier: every account without a paid subscription
// (including brand-new signups and canceled subscriptions) gets the free
// allowance — no DB or webhook changes needed.
export const PLAN_LIMITS: Record<PlanId, number> = {
  none: 100,
  starter: 10000,
  professional: 50000,
  business: 200000,
};

export const PLAN_DAILY_LIMITS: Record<PlanId, number> = {
  none: 10,
  starter: 500,
  professional: 2000,
  business: 5000,
};

export const PLAN_INFO: Record<
  PlanId,
  { name: string; price: number; listings: number; daily: number }
> = {
  none: { name: "Free", price: 0, listings: 100, daily: 10 },
  starter: { name: "Starter", price: 19, listings: 10000, daily: 500 },
  professional: { name: "Professional", price: 49, listings: 50000, daily: 2000 },
  business: { name: "Business", price: 99, listings: 200000, daily: 5000 },
};

// Enterprise is contact-only — custom limits, no self-serve checkout.
export const ENTERPRISE = {
  name: "Enterprise",
  priceLabel: "$249+",
  contact: "mailto:danyworks948@gmail.com?subject=ListJet%20Enterprise",
};
