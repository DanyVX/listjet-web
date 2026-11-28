"use client";

import { useState } from "react";
import { useId } from "react";
import { useStore } from "@/lib/StoreContext";
import Tooltip from "@/components/Tooltip";
import { IconChevronDown } from "@/components/Icons";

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

function ModeSwitch({
  pricingMode,
  onPricingModeChange,
  manualAllowed,
}: {
  pricingMode: "automatic" | "manual";
  onPricingModeChange: (m: "automatic" | "manual") => void;
  manualAllowed: boolean;
}) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--lj-s2)" }}>
      <Tooltip label="Pricing mode">
        Automatic uses your pricing formula for every item. Manual lets you
        type an exact selling price per item — only available with item
        numbers, where you can see each item before generating.
      </Tooltip>
      <div className="lj-seg" role="group" aria-label="Pricing mode">
        <button
          type="button"
                    aria-pressed={pricingMode === "automatic"}
          className={`lj-seg-btn ${pricingMode === "automatic" ? "active" : ""}`}
          onClick={() => onPricingModeChange("automatic")}
        >
          Automatic
        </button>
        <button
          type="button"
                    aria-pressed={pricingMode === "manual"}
          className={`lj-seg-btn ${pricingMode === "manual" ? "active" : ""}`}
          onClick={() => onPricingModeChange("manual")}
          disabled={!manualAllowed}
          title={manualAllowed ? undefined : "Switch the source to item numbers to set manual prices"}
        >
          Manual
        </button>
      </div>
    </span>
  );
}

function BulkAdjustments({
  bulk,
  onBulkChange,
  embedded = false,
}: {
  bulk: BulkPricingSettings;
  onBulkChange: (b: BulkPricingSettings) => void;
  // When embedded (e.g. inside its own tab) the fields render directly with
  // no disclosure toggle; otherwise it's a collapsible "Optional" section.
  embedded?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const fieldPrefix = useId();
  const { currentStore } = useStore();
  const activeCount =
    (bulk.bulkAdjustPct ? 1 : 0) + (bulk.round99 ? 1 : 0) + (bulk.priceFloor ? 1 : 0) + (bulk.priceCeiling ? 1 : 0);

  const fields = (
    <div className="lj-composer-fields" style={embedded ? undefined : { marginTop: "var(--lj-s3)" }}>
          <div className="lj-form-row lj-form-row-3">
            <div className="lj-field">
              <label className="lj-field-label" htmlFor={`${fieldPrefix}-bulkAdjustPct`}>Adjust all prices %</label>
              <input id={`${fieldPrefix}-bulkAdjustPct`}
                className="lj-input lj-mono"
                value={bulk.bulkAdjustPct}
                onChange={(e) => onBulkChange({ ...bulk, bulkAdjustPct: e.target.value })}
                placeholder="e.g. 10 or -15"
                inputMode="decimal"
              />
            </div>
            <div className="lj-field">
              <label className="lj-field-label" htmlFor={`${fieldPrefix}-priceFloor`}>Minimum price ({currentStore?.currency ?? "USD"})</label>
              <input id={`${fieldPrefix}-priceFloor`} className="lj-input lj-mono" value={bulk.priceFloor} onChange={(e) => onBulkChange({ ...bulk, priceFloor: e.target.value })} placeholder="None" inputMode="decimal" />
            </div>
            <div className="lj-field">
              <label className="lj-field-label" htmlFor={`${fieldPrefix}-priceCeiling`}>Maximum price ({currentStore?.currency ?? "USD"})</label>
              <input id={`${fieldPrefix}-priceCeiling`} className="lj-input lj-mono" value={bulk.priceCeiling} onChange={(e) => onBulkChange({ ...bulk, priceCeiling: e.target.value })} placeholder="None" inputMode="decimal" />
            </div>
          </div>
          <label className="lj-field-label" style={{ display: "inline-flex", alignItems: "center", gap: "var(--lj-s2)", cursor: "pointer" }}>
            <input
              type="checkbox"
              className="lj-check"
              checked={bulk.round99}
              onChange={(e) => onBulkChange({ ...bulk, round99: e.target.checked })}
            />
            Round every price to .99
          </label>
          <p className="lj-caption">
            Applied on top of automatic or manual prices, after generation.
            Lock an item in the queue to exclude it from these adjustments.
          </p>
    </div>
  );

  if (embedded) return fields;

  return (
    <div>
      <button type="button" className="lj-disclosure" aria-expanded={open} onClick={() => setOpen(!open)}>
        Bulk price adjustments
        <span className="lj-disclosure-meta">
          {activeCount > 0 ? `${activeCount} active` : "Optional"}
          <span className="lj-chev"><IconChevronDown /></span>
        </span>
      </button>
      {open && fields}
    </div>
  );
}

const PricingControls = { ModeSwitch, BulkAdjustments };
export default PricingControls;
