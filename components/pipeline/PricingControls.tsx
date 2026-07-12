"use client";

import { useState } from "react";
import Tooltip from "@/components/Tooltip";

export type BulkPricingSettings = {
  bulkAdjustPct: string;
  round99: boolean;
  priceFloor: string;
  priceCeiling: string;
};

export const DEFAULT_BULK: BulkPricingSettings = {
  bulkAdjustPct: "",
  round99: false,
  priceFloor: "",
  priceCeiling: "",
};

export function applyBulkPreview(price: number, bulk: BulkPricingSettings, locked: boolean): number {
  if (locked) return price;
  let p = price;
  const pct = parseFloat(bulk.bulkAdjustPct);
  if (!Number.isNaN(pct) && pct !== 0) p = p * (1 + pct / 100);
  if (bulk.round99) p = (p >= 1 ? Math.floor(p) : 0) + 0.99;
  const floor = parseFloat(bulk.priceFloor);
  if (!Number.isNaN(floor)) p = Math.max(p, floor);
  const ceil = parseFloat(bulk.priceCeiling);
  if (!Number.isNaN(ceil)) p = Math.min(p, ceil);
  return Math.max(0, Math.round(p * 100) / 100);
}

export default function PricingControls({
  pricingMode,
  onPricingModeChange,
  manualAllowed,
  bulk,
  onBulkChange,
}: {
  pricingMode: "automatic" | "manual";
  onPricingModeChange: (m: "automatic" | "manual") => void;
  manualAllowed: boolean;
  bulk: BulkPricingSettings;
  onBulkChange: (b: BulkPricingSettings) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="pricing-controls">
      <p className="text-caption" style={{ marginBottom: "0.5rem" }}>
        Pricing mode{" "}
        <Tooltip label="Pricing mode">
          Automatic uses your pricing formula for every item. Manual lets you
          type an exact selling price per item — only available in Single
          items mode, where you can see each item before generating.
        </Tooltip>
      </p>
      <div className="field-row" role="tablist" aria-label="Pricing mode">
        <button
          type="button"
          role="tab"
          aria-selected={pricingMode === "automatic"}
          className={`btn btn-sm ${pricingMode === "automatic" ? "btn-primary" : "btn-secondary"}`}
          style={{ flex: 1 }}
          onClick={() => onPricingModeChange("automatic")}
        >
          Automatic
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={pricingMode === "manual"}
          className={`btn btn-sm ${pricingMode === "manual" ? "btn-primary" : "btn-secondary"}`}
          style={{ flex: 1 }}
          onClick={() => onPricingModeChange("manual")}
          disabled={!manualAllowed}
          title={manualAllowed ? undefined : "Switch to Single items mode to set manual prices"}
        >
          Manual
        </button>
      </div>

      <button
        type="button"
        className="text-caption"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        style={{ cursor: "pointer", background: "none", border: "none", padding: 0, width: "100%", textAlign: "left", font: "inherit", color: "inherit", marginTop: "0.85rem", display: "flex", alignItems: "center", justifyContent: "space-between" }}
      >
        Bulk price adjustments <span aria-hidden>{open ? "▾" : "▸"}</span>
      </button>
      {open && (
        <>
          <div className="field-row" style={{ marginTop: "0.6rem" }}>
            <div className="field">
              <label>Adjust all prices %</label>
              <input
                className="mono"
                value={bulk.bulkAdjustPct}
                onChange={(e) => onBulkChange({ ...bulk, bulkAdjustPct: e.target.value })}
                placeholder="e.g. 10 or -15"
                inputMode="decimal"
              />
            </div>
            <div className="field" style={{ display: "flex", alignItems: "flex-end", paddingBottom: "0.55rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginBottom: 0 }}>
                <input
                  type="checkbox"
                  checked={bulk.round99}
                  onChange={(e) => onBulkChange({ ...bulk, round99: e.target.checked })}
                  style={{ width: "auto" }}
                />
                Round to .99
              </label>
            </div>
          </div>
          <div className="field-row">
            <div className="field">
              <label>Minimum price $</label>
              <input className="mono" value={bulk.priceFloor} onChange={(e) => onBulkChange({ ...bulk, priceFloor: e.target.value })} placeholder="No minimum" inputMode="decimal" />
            </div>
            <div className="field">
              <label>Maximum price $</label>
              <input className="mono" value={bulk.priceCeiling} onChange={(e) => onBulkChange({ ...bulk, priceCeiling: e.target.value })} placeholder="No maximum" inputMode="decimal" />
            </div>
          </div>
          <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "-0.4rem", marginBottom: "0.5rem" }}>
            Applied on top of automatic or manual prices, after generation. Lock
            an item in the queue below to exclude it from these adjustments.
          </p>
        </>
      )}
    </div>
  );
}
