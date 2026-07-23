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
