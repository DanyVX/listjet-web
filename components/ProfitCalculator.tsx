"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

// Port of core/pricing.py's `_calculate_multiplier` — same fixed eBay fee,
// same rounding, same minimum-price and safety-cap checks. Kept as a
// standalone calc (rather than calling the API) since this runs on the
// marketing page for signed-out visitors and needs to feel instant.
const EBAY_FIXED_FEE = 0.3;
const MIN_PRICE = 0.99;
const MAX_MULTIPLIER = 10;

type CalcResult =
  | { viable: true; listingPrice: number; ebayFee: number; adCost: number; netProfit: number; marginPct: number }
  | { viable: false; reason: string };

function calculate(supplierPrice: number, multiplier: number, feeRatePct: number, adRatePct: number): CalcResult {
  if (multiplier > MAX_MULTIPLIER) {
    return { viable: false, reason: `That multiplier is above the ${MAX_MULTIPLIER}× safety cap — likely a typo.` };
  }
  const listingPrice = Math.ceil(supplierPrice * multiplier * 100) / 100;
  if (listingPrice < MIN_PRICE) {
    return { viable: false, reason: `That prices out at $${listingPrice.toFixed(2)}, below eBay's $${MIN_PRICE} minimum. Try a higher multiplier.` };
  }
  const feeRate = feeRatePct / 100;
  const adRate = adRatePct / 100;
  const ebayFee = Math.round((listingPrice * feeRate + EBAY_FIXED_FEE) * 100) / 100;
  const adCost = Math.round(listingPrice * adRate * 100) / 100;
  const netProfit = Math.round((listingPrice - ebayFee - adCost - supplierPrice) * 100) / 100;
  const marginPct = listingPrice ? Math.round((netProfit / listingPrice) * 10000) / 100 : 0;
  return { viable: true, listingPrice, ebayFee, adCost, netProfit, marginPct };
}

export default function ProfitCalculator() {
  const [supplierPrice, setSupplierPrice] = useState("12.50");
  const [multiplier, setMultiplier] = useState("2");
  const [feeRate, setFeeRate] = useState("13.6");
  const [adRate, setAdRate] = useState("0");

  const result = useMemo(() => {
    const sp = parseFloat(supplierPrice);
    const mult = parseFloat(multiplier);
    const fee = parseFloat(feeRate);
    const ad = parseFloat(adRate);
    if (!sp || sp <= 0 || !mult || mult <= 0 || Number.isNaN(fee) || Number.isNaN(ad)) return null;
    return calculate(sp, mult, fee, ad);
  }, [supplierPrice, multiplier, feeRate, adRate]);

  return (
    <div className="card card-bordered profit-calc">
      <div className="profit-calc-grid">
        <div className="profit-calc-inputs">
          <div className="field-row">
            <div className="field">
              <label htmlFor="pc-supplier">Supplier price</label>
              <input id="pc-supplier" inputMode="decimal" value={supplierPrice} onChange={(e) => setSupplierPrice(e.target.value)} placeholder="12.50" />
            </div>
            <div className="field">
              <label htmlFor="pc-multiplier">Your markup (×)</label>
              <input id="pc-multiplier" inputMode="decimal" value={multiplier} onChange={(e) => setMultiplier(e.target.value)} placeholder="2" />
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label htmlFor="pc-fee">eBay fee %</label>
              <input id="pc-fee" inputMode="decimal" value={feeRate} onChange={(e) => setFeeRate(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="pc-ad">Ad rate % (optional)</label>
              <input id="pc-ad" inputMode="decimal" value={adRate} onChange={(e) => setAdRate(e.target.value)} />
            </div>
          </div>
        </div>

        <div className="profit-calc-output">
          {!result && (
            <p className="text-body" style={{ color: "var(--text-secondary)" }}>
              Enter a supplier price to see what you&apos;d actually keep.
            </p>
          )}
          {result && !result.viable && <p className="profit-calc-warning">{result.reason}</p>}
          {result && result.viable && (
            <>
              <div className="profit-calc-stats">
                <div className="stat">
                  <div className="stat-num">${result.listingPrice.toFixed(2)}</div>
                  <div className="stat-label">List at</div>
                </div>
                <div className="stat">
                  <div className="stat-num">${result.ebayFee.toFixed(2)}</div>
                  <div className="stat-label">eBay fee</div>
                </div>
                <div className="stat profit-calc-highlight">
                  <div className="stat-num">${result.netProfit.toFixed(2)}</div>
                  <div className="stat-label">You keep</div>
                </div>
              </div>
              <p className="text-body profit-calc-cta-line">
                <strong>{result.marginPct.toFixed(1)}% margin.</strong> This is the exact
                formula ListJet runs on every item in a supplier&apos;s catalog — set it
                once, not per listing.{" "}
                <Link href="/signup" className="link-accent">Try it free →</Link>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
