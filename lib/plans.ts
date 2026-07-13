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

export const PLAN_DAILY_LIMITS: Record<PlanId, number> = {
  none: 5,
  starter: 60,
  professional: 160,
  business: 300,
};

export const PLAN_INFO: Record<
  PlanId,
  { name: string; price: number; listings: number; daily: number }
> = {
  none: { name: "Free", price: 0, listings: 25, daily: 5 },
  starter: { name: "Starter", price: 19, listings: 600, daily: 60 },
  professional: { name: "Professional", price: 49, listings: 1600, daily: 160 },
  business: { name: "Business", price: 99, listings: 3000, daily: 300 },
};

// Enterprise is contact-only — custom limits, no self-serve checkout.
export const ENTERPRISE = {
  name: "Enterprise",
  priceLabel: "$249+",
  contact: "mailto:danyworks948@gmail.com?subject=ListJet%20Enterprise",
};
