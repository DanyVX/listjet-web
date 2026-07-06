export type PlanId = "none" | "starter" | "pro" | "max";

export const PLAN_LIMITS: Record<PlanId, number> = {
  none: 0,
  starter: 500,
  pro: 2000,
  max: 10000,
};

export const PLAN_INFO: Record<
  Exclude<PlanId, "none">,
  { name: string; price: number; listings: number }
> = {
  starter: { name: "Starter", price: 5, listings: 500 },
  pro: { name: "Pro", price: 15, listings: 2000 },
  max: { name: "Max", price: 50, listings: 10000 },
};
