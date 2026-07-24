/**
 * ebayFees.ts — eBay fee model (US + UK) for the in-app fee & profit calculator.
 *
 * Numbers are current-as-of-2026 approximations from eBay's published fee
 * schedules. eBay tiers some categories by sale price and store discounts are
 * category-specific, so the UI labels these as approximate and offers a
 * "Custom rate" escape hatch. Kept as a plain (no-React) module so the math is
 * reusable and easy to reason about.
 *
 * UK-specific simplifications, both covered by the same "approximate, use
 * Custom rate if this doesn't match your account" disclaimer the US side
 * already carries:
 *   - The per-order fee (£0.30 / £0.40 at the £10 threshold) reuses the same
 *     PER_ORDER_FEE_LOW/HIGH/THRESHOLD constants as the US side — eBay UK's
 *     published thresholds are the same numbers, just in GBP.
 *   - eBay UK also charges a small Regulatory Operating Fee (~0.35% of the
 *     sale, introduced April 2024) that isn't modelled as its own line item
 *     here — it's within the margin the "approximation" framing already
 *     covers, and the store tiers/discounts aren't UK-verified either.
 */

export type EbayCategory = { id: string; label: string; fvfPct: number };

// fvfPct = final value fee as a percent of the total sale (item + shipping
// charged + sales tax). "custom" lets the user type their own rate.
export const EBAY_CATEGORIES: EbayCategory[] = [
  { id: "standard", label: "Most categories", fvfPct: 13.6 },
  { id: "clothing", label: "Clothing, Shoes & Accessories", fvfPct: 13.6 },
  { id: "electronics", label: "Electronics", fvfPct: 13.6 },
  { id: "home", label: "Home & Garden", fvfPct: 13.6 },
  { id: "toys", label: "Toys & Hobbies", fvfPct: 13.6 },
  { id: "sporting", label: "Sporting Goods", fvfPct: 13.6 },
  { id: "motors_parts", label: "eBay Motors: Parts & Accessories", fvfPct: 13.6 },
  { id: "jewelry", label: "Jewelry & Watches", fvfPct: 15 },
  { id: "books_media", label: "Books, Movies & Music", fvfPct: 15.3 },
  { id: "guitars", label: "Guitars & Basses", fvfPct: 6.7 },
  { id: "heavy_equipment", label: "Heavy Equipment", fvfPct: 3 },
  { id: "custom", label: "Custom rate…", fvfPct: 13.6 },
];

// eBay UK (ebay.co.uk) business-seller FVF — most categories fall in the
// 9.9%-12.9% published range; 12.8% is used here as the representative
// "most categories" rate (mirrors the US list's approach of one rate for
// the common case plus a Custom-rate escape hatch, rather than every
// category eBay UK actually distinguishes).
export const EBAY_CATEGORIES_UK: EbayCategory[] = [
  { id: "standard", label: "Most categories", fvfPct: 12.8 },
  { id: "clothing", label: "Clothing, Shoes & Accessories", fvfPct: 12.8 },
  { id: "electronics", label: "Electronics", fvfPct: 12.8 },
  { id: "home", label: "Home & Garden", fvfPct: 12.8 },
  { id: "custom", label: "Custom rate…", fvfPct: 12.8 },
];

/** Fee-schedule category list for a store's country — "US" gets the fuller
 * US list, anything else (currently just UK stores) gets the UK list. */
export function categoriesFor(country: string | undefined): EbayCategory[] {
  return country && country !== "US" ? EBAY_CATEGORIES_UK : EBAY_CATEGORIES;
}

export type StoreTier = { id: string; label: string; fvfDiscountPct: number };

// Approximate FVF reduction from an eBay Store subscription. eBay's real
// discount depends on the category; these are representative typical values.
export const STORE_TIERS: StoreTier[] = [
  { id: "none", label: "No store", fvfDiscountPct: 0 },
  { id: "starter", label: "Starter store", fvfDiscountPct: 0.4 },
  { id: "basic", label: "Basic store", fvfDiscountPct: 0.9 },
  { id: "premium", label: "Premium store", fvfDiscountPct: 1.0 },
  { id: "anchor", label: "Anchor store", fvfDiscountPct: 1.2 },
];

// Per-order fee: $0.30 if the order total is $10 or less, else $0.40. Charged
// once per order. International sales add a flat 1.65% of the total.
export const PER_ORDER_FEE_LOW = 0.3;
export const PER_ORDER_FEE_HIGH = 0.4;
export const PER_ORDER_THRESHOLD = 10;
export const INTERNATIONAL_FEE_PCT = 1.65;

export function perOrderFeeFor(gross: number): number {
  return gross <= PER_ORDER_THRESHOLD ? PER_ORDER_FEE_LOW : PER_ORDER_FEE_HIGH;
}

// Category rate minus any store discount, never below 0.
export function effectiveFvfPct(categoryFvfPct: number, storeDiscountPct: number): number {
  return Math.max(0, categoryFvfPct - storeDiscountPct);
}

export type FeeInputs = {
  price: number; // item sale price
  shipCharged: number; // shipping charged to the buyer
  itemCost: number; // your cost of the item
  shipCost: number; // your shipping cost
  fvfPct: number; // effective final value fee % (after any store discount)
  adRatePct: number; // promoted listings ad rate %
  international: boolean;
};

export type FeeResult = {
  gross: number;
  fvf: number;
  perOrderFee: number;
  promoted: number;
  international: number;
  totalFees: number;
  totalCost: number;
  netProfit: number;
  marginPct: number;
  roiPct: number | null;
  breakEvenPrice: number | null;
  effectiveFvfPct: number;
};

/**
 * Full fee/profit breakdown for a given sale. Returns null until a positive
 * sale price is entered. Break-even is the item price at which net profit
 * crosses zero (holding shipping charged, costs, and rates fixed) — it mirrors
 * the price-solve used by the pricing preview, and picks the correct per-order
 * fee tier for the resulting order total.
 */
export function computeEbayFees(inp: FeeInputs): FeeResult | null {
  if (!(inp.price > 0)) return null;

  const gross = inp.price + inp.shipCharged;
  const fvfRate = inp.fvfPct / 100;
  const adRate = inp.adRatePct / 100;
  const intlRate = inp.international ? INTERNATIONAL_FEE_PCT / 100 : 0;

  const fvf = gross * fvfRate;
  const perOrderFee = perOrderFeeFor(gross);
  const promoted = gross * adRate;
  const international = gross * intlRate;
  const totalFees = fvf + perOrderFee + promoted + international;
  const totalCost = inp.itemCost + inp.shipCost;
  const netProfit = gross - totalFees - totalCost;
  const marginPct = gross > 0 ? (netProfit / gross) * 100 : 0;
  const roiPct = totalCost > 0 ? (netProfit / totalCost) * 100 : null;

  let breakEvenPrice: number | null = null;
  const rateFactor = 1 - fvfRate - adRate - intlRate;
  if (rateFactor > 0) {
    // Assume the higher per-order tier first; fall back to the low tier when
    // the resulting order total lands at or below the $10 threshold.
    let g = (totalCost + PER_ORDER_FEE_HIGH) / rateFactor;
    if (g <= PER_ORDER_THRESHOLD) g = (totalCost + PER_ORDER_FEE_LOW) / rateFactor;
    breakEvenPrice = Math.max(0, g - inp.shipCharged);
  }

  return {
    gross,
    fvf,
    perOrderFee,
    promoted,
    international,
    totalFees,
    totalCost,
    netProfit,
    marginPct,
    roiPct,
    breakEvenPrice,
    effectiveFvfPct: inp.fvfPct,
  };
}
