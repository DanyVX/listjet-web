import { describe, it, expect } from "vitest";
import {
  computeEbayFees,
  perOrderFeeFor,
  effectiveFvfPct,
  categoriesFor,
  EBAY_CATEGORIES,
  EBAY_CATEGORIES_UK,
  PER_ORDER_FEE_LOW,
  PER_ORDER_FEE_HIGH,
  PER_ORDER_THRESHOLD,
  INTERNATIONAL_FEE_PCT,
} from "../ebayFees";

/**
 * The fee calculator is what a seller uses to decide whether a listing is
 * worth posting. If the math drifts they price below cost on every item and
 * won't notice until they reconcile a payout, so these pin the arithmetic
 * rather than just checking it returns a number.
 */

const base = {
  price: 100,
  shipCharged: 0,
  itemCost: 0,
  shipCost: 0,
  fvfPct: 13.6,
  adRatePct: 0,
  international: false,
};

describe("perOrderFeeFor", () => {
  it("charges the low fee at or below the threshold", () => {
    expect(perOrderFeeFor(PER_ORDER_THRESHOLD)).toBe(PER_ORDER_FEE_LOW);
    expect(perOrderFeeFor(5)).toBe(PER_ORDER_FEE_LOW);
  });

  it("charges the high fee above the threshold", () => {
    expect(perOrderFeeFor(PER_ORDER_THRESHOLD + 0.01)).toBe(PER_ORDER_FEE_HIGH);
    expect(perOrderFeeFor(100)).toBe(PER_ORDER_FEE_HIGH);
  });

  it("treats the threshold itself as the low tier, not the high one", () => {
    // Off-by-one here silently overcharges every order at exactly $10.
    expect(perOrderFeeFor(10)).toBe(0.3);
  });
});

describe("effectiveFvfPct", () => {
  it("subtracts a store discount from the category rate", () => {
    expect(effectiveFvfPct(13.6, 1.6)).toBeCloseTo(12.0, 10);
  });

  it("is unchanged with no discount", () => {
    expect(effectiveFvfPct(13.6, 0)).toBeCloseTo(13.6, 10);
  });

  it("never returns a negative rate", () => {
    expect(effectiveFvfPct(3, 10)).toBeGreaterThanOrEqual(0);
  });
});

describe("computeEbayFees", () => {
  it("returns null until a positive price is entered", () => {
    expect(computeEbayFees({ ...base, price: 0 })).toBeNull();
    expect(computeEbayFees({ ...base, price: -1 })).toBeNull();
  });

  it("computes the FVF on item + shipping charged, not item alone", () => {
    // eBay charges FVF on the full order total. Computing it on the item
    // only under-reports the fee on every listing with paid shipping.
    const r = computeEbayFees({ ...base, price: 100, shipCharged: 20 })!;
    expect(r.gross).toBe(120);
    expect(r.fvf).toBeCloseTo(120 * 0.136, 10);
  });

  it("adds the per-order fee on top of the percentage fee", () => {
    const r = computeEbayFees(base)!;
    expect(r.perOrderFee).toBe(PER_ORDER_FEE_HIGH);
    expect(r.totalFees).toBeCloseTo(100 * 0.136 + 0.4, 10);
  });

  it("applies the international uplift only when flagged", () => {
    const dom = computeEbayFees(base)!;
    const intl = computeEbayFees({ ...base, international: true })!;
    expect(dom.international).toBe(0);
    expect(intl.international).toBeCloseTo(100 * (INTERNATIONAL_FEE_PCT / 100), 10);
    expect(intl.netProfit).toBeLessThan(dom.netProfit);
  });

  it("applies the promoted-listings ad rate", () => {
    const r = computeEbayFees({ ...base, adRatePct: 5 })!;
    expect(r.promoted).toBeCloseTo(5, 10);
  });

  it("honours a custom fee rate", () => {
    const r = computeEbayFees({ ...base, fvfPct: 3 })!;
    expect(r.fvf).toBeCloseTo(3, 10);
    expect(r.effectiveFvfPct).toBe(3);
  });

  it("nets profit after every fee and cost", () => {
    const r = computeEbayFees({ ...base, itemCost: 40, shipCost: 10 })!;
    const expected = 100 - (100 * 0.136 + 0.4) - 50;
    expect(r.netProfit).toBeCloseTo(expected, 10);
    expect(r.totalCost).toBe(50);
  });

  it("reports ROI against cost, and null when there is no cost", () => {
    const withCost = computeEbayFees({ ...base, itemCost: 50 })!;
    expect(withCost.roiPct).toBeCloseTo((withCost.netProfit / 50) * 100, 10);
    expect(computeEbayFees(base)!.roiPct).toBeNull();
  });

  it("break-even price actually nets ~zero when fed back in", () => {
    // The strongest check available: solve for break-even, then run the
    // calculator at that price and confirm profit really is ~0. A drifting
    // solve would still look plausible without this.
    const inputs = { ...base, itemCost: 40, shipCost: 10 };
    const be = computeEbayFees(inputs)!.breakEvenPrice!;
    const atBreakEven = computeEbayFees({ ...inputs, price: be })!;
    expect(atBreakEven.netProfit).toBeCloseTo(0, 2);
  });

  it("margin is negative when priced below cost", () => {
    const r = computeEbayFees({ ...base, price: 10, itemCost: 50 })!;
    expect(r.netProfit).toBeLessThan(0);
    expect(r.marginPct).toBeLessThan(0);
  });
});

describe("category tables", () => {
  it("gives UK stores the UK table and everyone else the US table", () => {
    expect(categoriesFor("UK")).toBe(EBAY_CATEGORIES_UK);
    expect(categoriesFor("GB")).toBe(EBAY_CATEGORIES_UK);
    expect(categoriesFor("US")).toBe(EBAY_CATEGORIES);
    expect(categoriesFor(undefined)).toBe(EBAY_CATEGORIES);
  });

  it("every category has a sane positive rate", () => {
    for (const c of [...EBAY_CATEGORIES, ...EBAY_CATEGORIES_UK]) {
      expect(c.fvfPct).toBeGreaterThan(0);
      expect(c.fvfPct).toBeLessThan(50);
    }
  });

  it("the standard US rate matches the tool's pricing default", () => {
    // Guards the 13.25 -> 13.6 alignment from the other direction: if this
    // and DEFAULT_PRICING.marketplace_fee in app/tool/page.tsx diverge
    // again, generated prices are under-costed against what the calculator
    // tells the seller they'll net.
    expect(EBAY_CATEGORIES.find((c) => c.id === "standard")!.fvfPct).toBe(13.6);
  });

  it("offers a custom-rate escape hatch on both marketplaces", () => {
    expect(EBAY_CATEGORIES.some((c) => c.id === "custom")).toBe(true);
    expect(EBAY_CATEGORIES_UK.some((c) => c.id === "custom")).toBe(true);
  });
});
