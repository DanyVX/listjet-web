"use client";

import { useEffect, useState } from "react";
import type { ListingSummary } from "@/lib/useGenerationStream";
import { IconX } from "@/components/Icons";
import { useStore } from "@/lib/StoreContext";

const CURRENCY_SYMBOLS: Record<string, string> = { USD: "US $", GBP: "£" };
const TITLE_MAX = 80;

/**
 * eBay-style preview of a generated listing, so the user can see roughly
 * how it will look live before uploading the CSV. The title is editable
 * here too — edits are lifted to the parent (same title-edits map the
 * table uses) so the CSV download reflects whatever was typed.
 */
export default function ListingPreview({
  listing,
  location,
  quantity,
  titleValue,
  onTitleEdit,
  onClose,
}: {
  listing: ListingSummary;
  location?: string;
  quantity?: number;
  titleValue?: string;
  onTitleEdit?: (sku: string, title: string) => void;
  onClose: () => void;
}) {
  const { currentStore } = useStore();
  const currencySymbol = CURRENCY_SYMBOLS[currentStore?.currency ?? "USD"] ?? `${currentStore?.currency ?? "USD"} `;
  const title = titleValue ?? listing.title;
  const [imgFailed, setImgFailed] = useState(false);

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
      aria-label={`Listing preview: ${title}`}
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
            {listing.image && !imgFailed ? (
              <img
                src={listing.image}
                alt={title}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                style={{ width: "100%", borderRadius: 8, border: "1px solid var(--lj-border)", objectFit: "contain", aspectRatio: "1 / 1", background: "#fff" }}
              />
            ) : (
              <div className="lj-caption" style={{ display: "grid", placeItems: "center", aspectRatio: "1 / 1", border: "1px dashed var(--lj-border)", borderRadius: 8 }}>
                No photo
              </div>
            )}
          </div>

          <div style={{ flex: "1 1 300px", minWidth: 260 }}>
            <label className="lj-caption" htmlFor="preview-title-edit" style={{ display: "block", marginBottom: 4 }}>
              Title — editable
            </label>
            <textarea
              id="preview-title-edit"
              className="lj-textarea"
              rows={2}
              value={title}
              onChange={(e) => onTitleEdit?.(listing.sku, e.target.value)}
              style={{ fontSize: "1.02rem", lineHeight: 1.35, resize: "vertical" }}
            />
            <div
              className="lj-mono"
              style={{
                fontSize: "0.75rem",
                margin: "4px 0 var(--lj-s3)",
                color: title.length > TITLE_MAX ? "var(--lj-err)" : title.length >= TITLE_MAX - 8 ? "var(--lj-warn)" : "var(--lj-faint)",
              }}
            >
              {title.length}/{TITLE_MAX}
              {title.length > TITLE_MAX ? " — over eBay's limit, this row won't upload" : ""}
            </div>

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
