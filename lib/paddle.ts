import type { PlanId } from "./plans";

/**
 * Paddle price IDs → ListJet plans.
 * Fill these in .env.local after creating the three products
 * (Starter / Pro / Max) in the Paddle dashboard.
 * Each Paddle price ID looks like: pri_01h1vjfevh5etwq3rb416a23h2
 */
export const PADDLE_PRICE_IDS: Record<Exclude<PlanId, "none">, string> = {
  starter: process.env.NEXT_PUBLIC_PADDLE_PRICE_STARTER ?? "",
  pro: process.env.NEXT_PUBLIC_PADDLE_PRICE_PRO ?? "",
  max: process.env.NEXT_PUBLIC_PADDLE_PRICE_MAX ?? "",
};

/** Reverse lookup: Paddle price ID → plan id (used by the webhook). */
export function planFromPriceId(priceId: string): Exclude<PlanId, "none"> | null {
  for (const [plan, id] of Object.entries(PADDLE_PRICE_IDS)) {
    if (id && id === priceId) return plan as Exclude<PlanId, "none">;
  }
  return null;
}

export const PADDLE_ENV =
  (process.env.NEXT_PUBLIC_PADDLE_ENV === "production" ? "production" : "sandbox") as
    | "sandbox"
    | "production";

export const PADDLE_CLIENT_TOKEN = process.env.NEXT_PUBLIC_PADDLE_CLIENT_TOKEN ?? "";
