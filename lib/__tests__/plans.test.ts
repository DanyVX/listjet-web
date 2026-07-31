import { describe, it, expect } from "vitest";
import { PLAN_LIMITS, PLAN_DAILY_LIMITS, PLAN_INFO, type PlanId } from "../plans";

/**
 * Invariants, not values — the point is that the three tables can't drift
 * apart. PLAN_LIMITS drives what the server actually enforces while
 * PLAN_INFO drives what the pricing page promises, so a mismatch means
 * selling something we don't deliver (or delivering more than we charge
 * for) with nothing to catch it.
 */

const ALL: PlanId[] = ["none", "starter", "professional", "business"];

describe("plan table consistency", () => {
  it("every plan appears in all three tables", () => {
    for (const p of ALL) {
      expect(PLAN_LIMITS[p]).toBeTypeOf("number");
      expect(PLAN_DAILY_LIMITS[p]).toBeTypeOf("number");
      expect(PLAN_INFO[p]).toBeDefined();
    }
  });

  it("PLAN_INFO.listings matches the enforced monthly limit", () => {
    for (const p of ALL) {
      expect(PLAN_INFO[p].listings).toBe(PLAN_LIMITS[p]);
    }
  });

  it("PLAN_INFO.daily matches the enforced daily limit", () => {
    for (const p of ALL) {
      expect(PLAN_INFO[p].daily).toBe(PLAN_DAILY_LIMITS[p]);
    }
  });

  it("a daily cap never exceeds the monthly allowance", () => {
    // A daily cap above the monthly limit is unreachable and would mean the
    // pricing page advertises a number the user can never actually hit.
    for (const p of ALL) {
      expect(PLAN_DAILY_LIMITS[p]).toBeLessThanOrEqual(PLAN_LIMITS[p]);
    }
  });

  it("limits increase with price", () => {
    const paid: PlanId[] = ["starter", "professional", "business"];
    for (let i = 1; i < paid.length; i++) {
      expect(PLAN_INFO[paid[i]].price).toBeGreaterThan(PLAN_INFO[paid[i - 1]].price);
      expect(PLAN_LIMITS[paid[i]]).toBeGreaterThan(PLAN_LIMITS[paid[i - 1]]);
    }
  });
});

describe("free tier", () => {
  it("is free and the smallest plan", () => {
    expect(PLAN_INFO.none.price).toBe(0);
    for (const p of ["starter", "professional", "business"] as PlanId[]) {
      expect(PLAN_LIMITS.none).toBeLessThan(PLAN_LIMITS[p]);
    }
  });

  it("is throttled below its monthly allowance", () => {
    // Deliberate: free generations spend the shared eBay keyset quota that
    // paying customers depend on, so the monthly allowance is spread over
    // several days rather than being drainable in one burst. If these ever
    // become equal again the abuse protection is gone.
    expect(PLAN_DAILY_LIMITS.none).toBeLessThan(PLAN_LIMITS.none);
  });

  it("paid plans are NOT daily-throttled", () => {
    // Paid users must be able to run their whole monthly allowance in one
    // day — a Business customer doing a 3,000-listing migration shouldn't
    // be told to come back tomorrow.
    for (const p of ["starter", "professional", "business"] as PlanId[]) {
      expect(PLAN_DAILY_LIMITS[p]).toBe(PLAN_LIMITS[p]);
    }
  });
});
