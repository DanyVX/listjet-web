"use client";

import { useEffect } from "react";
import type { ListingSummary } from "@/lib/useGenerationStream";
import { IconX } from "@/components/Icons";
import { useStore } from "@/lib/StoreContext";

const CURRENCY_SYMBOLS: Record<string, string> = { USD: "US $", GBP: "£" };

/**
 * eBay-style preview of a generated listing, so the user can see roughly
 * how it will look live before uploading the CSV. Read-only — nothing
 * here is editable; it renders exactly what's in the batch.
 */
export default function ListingPreview({
  listing,
  location,
  quantity,
  onClose,
}: {
  listing: ListingSummary;
  location?: string;
  quantity?: number;
  onClose: () => void;
}) {
  const { currentStore } = useStore();
  const currencySymbol = CURRENCY_SYMBOLS[currentStore?.currency ?? "USD"] ?? `${currentStore?.currency ?? "USD"} `;

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Listing preview: ${listing.title}`}
      onClick={onClose}
      style={{
        position: "fixed", inset: 0, zIndex: 200,
        background: "rgba(0,0,0,0.55)",
        display: "grid", placeItems: "center", padding: "var(--lj-s4)",
      }}
    >
      <div
        className="lj-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: 720, width: "100%", maxHeight: "90vh", overflowY: "auto", padding: "var(--lj-s5)" }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)", marginBottom: "var(--lj-s3)" }}>
          <span className="lj-caption">Listing preview — how buyers will roughly see it on eBay</span>
          <span className="lj-toolbar-spacer" />
          <button type="button" className="lj-queue-act" aria-label="Close preview" onClick={onClose}>
            <IconX />
          </button>
        </div>

        <div style={{ display: "flex", gap: "var(--lj-s5)", flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 240px", minWidth: 220 }}>
            {listing.image ? (
              <img
                src={listing.image}
                alt={listing.title}
                style={{ width: "100%", borderRadius: 8, border: "1px solid var(--lj-border)", objectFit: "contain", aspectRatio: "1 / 1", background: "#fff" }}
              />
            ) : (
              <div className="lj-caption" style={{ display: "grid", placeItems: "center", aspectRatio: "1 / 1", border: "1px dashed var(--lj-border)", borderRadius: 8 }}>
                No photo
              </div>
            )}
          </div>

          <div style={{ flex: "1 1 300px", minWidth: 260 }}>
            <h2 style={{ fontSize: "1.05rem", lineHeight: 1.35, marginBottom: "var(--lj-s3)" }}>{listing.title}</h2>

            <div style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "var(--lj-s2)" }}>
              {currencySymbol}{listing.price.toFixed(2)}
              {listing.price_source === "manual" && (
                <span className="lj-badge lj-badge-gold plain" style={{ marginLeft: 8, verticalAlign: "middle" }}>manual price</span>
              )}
            </div>

            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "4px 12px", fontSize: "0.85rem" }}>
              <dt style={{ color: "var(--lj-muted)" }}>Source price</dt>
              <dd className="lj-mono">{currencySymbol}{listing.source_price.toFixed(2)}</dd>
              <dt style={{ color: "var(--lj-muted)" }}>Category</dt>
              <dd>
                {listing.category_name
                  ? `${listing.category_name} (${listing.category})`
                  : listing.category || "Suggested by eBay on upload"}
              </dd>
              <dt style={{ color: "var(--lj-muted)" }}>SKU</dt>
              <dd className="lj-mono">{listing.sku}</dd>
              {quantity ? (
                <>
                  <dt style={{ color: "var(--lj-muted)" }}>Quantity</dt>
                  <dd>{quantity}</dd>
                </>
              ) : null}
              {location ? (
                <>
                  <dt style={{ color: "var(--lj-muted)" }}>Ships from</dt>
                  <dd>{location}</dd>
                </>
              ) : null}
              {listing.item_id ? (
                <>
                  <dt style={{ color: "var(--lj-muted)" }}>Source item</dt>
                  <dd className="lj-mono">{listing.item_id}</dd>
                </>
              ) : null}
            </dl>

            <p className="lj-caption" style={{ marginTop: "var(--lj-s4)" }}>
              Final look depends on your eBay store theme, shipping options and
              the category eBay assigns — this preview shows the data that will
              be uploaded.
            </p>
          </div>
        </div>

        {listing.description_html && (
          <div style={{ marginTop: "var(--lj-s5)" }}>
            <span className="lj-caption">Description — the themed HTML buyers will see</span>
            {/* Sandboxed so the listing's inline styles/markup render exactly
                as on eBay without touching the app's own styles or scripts. */}
            <iframe
              title={`Description preview: ${listing.title}`}
              sandbox=""
              srcDoc={listing.description_html}
              style={{
                width: "100%",
                height: 460,
                marginTop: "var(--lj-s2)",
                border: "1px solid var(--lj-border)",
                borderRadius: 8,
                background: "#fff",
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
