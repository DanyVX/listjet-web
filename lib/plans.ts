export type PlanId = "none" | "starter" | "professional" | "business";

// "none" is the Free tier: every account without a paid subscription
// (including brand-new signups and canceled subscriptions) gets the free
// allowance — no DB or webhook changes needed.
export const PLAN_LIMITS: Record<PlanId, number> = {
  none: 100,
  starter: 5000,
  professional: 25000,
  business: 50000,
};

export const PLAN_DAILY_LIMITS: Record<PlanId, number> = {
  none: 10,
  starter: 200,
  professional: 1000,
  business: 2000,
};

export const PLAN_INFO: Record<
  PlanId,
  { name: string; price: number; listings: number; daily: number }
> = {
  none: { name: "Free", price: 0, listings: 100, daily: 10 },
  starter: { name: "Starter", price: 19, listings: 5000, daily: 200 },
  professional: { name: "Professional", price: 49, listings: 25000, daily: 1000 },
  business: { name: "Business", price: 99, listings: 50000, daily: 2000 },
};

// Enterprise is contact-only — custom limits, no self-serve checkout.
export const ENTERPRISE = {
  name: "Enterprise",
  priceLabel: "$249+",
  contact: "mailto:danyworks948@gmail.com?subject=ListJet%20Enterprise",
};
