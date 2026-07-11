"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { showToast } from "@/components/ToastHost";

type CsvFile = { filename: string | null; content: string | null };
type ApiResult = {
  status: string;
  message?: string;
  rows?: number;
  total_value?: number;
  keyword?: string;
  supplier?: string;
  ebay_csv?: CsvFile;
  tracking_csv?: CsvFile;
};

const DEFAULT_PRICING = {
  source_buffer: "1.00",
  price_offset: "0.30",
  ad_rate: "0.00",
  marketplace_fee: "0.1325",
  other_deduction: "0.00",
  target_profit: "0.15",
};

export default function Tool() {
  const router = useRouter();

  // form state
  const [mode, setMode] = useState<"search" | "items">("search");
  const [seller, setSeller] = useState("");
  const [keyword, setKeyword] = useState("");
  const [itemIdsText, setItemIdsText] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [condition, setCondition] = useState("ANY");
  const [quantity, setQuantity] = useState("1");
  const [maxItems, setMaxItems] = useState("25");
  const [location, setLocation] = useState("");
  const [postal, setPostal] = useState("");
  const [siteId, setSiteId] = useState("US");
  const [pricing, setPricing] = useState(DEFAULT_PRICING);
  const [showPricing, setShowPricing] = useState(false);

  // run state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ApiResult | null>(null);

  function setP(k: keyof typeof DEFAULT_PRICING, v: string) {
    setPricing((p) => ({ ...p, [k]: v }));
  }

  function previewPrice(src: number): string {
    const b = parseFloat(pricing.source_buffer) || 1;
    const o = parseFloat(pricing.price_offset) || 0;
    const div =
      1 -
      (parseFloat(pricing.ad_rate) || 0) -
      (parseFloat(pricing.marketplace_fee) || 0) -
      (parseFloat(pricing.other_deduction) || 0) -
      (parseFloat(pricing.target_profit) || 0);
    if (div <= 0) return "—";
    return ((src * b + o) / div).toFixed(2);
  }

  // Pull the 9-19 digit item numbers out of whatever the user pasted —
  // bare numbers, one per line, comma separated, or full listing URLs.
  function parseItemIds(text: string): string[] {
    return [...new Set(text.match(/\d{9,19}/g) ?? [])];
  }

  async function generate() {
    setError("");
    setResult(null);

    const itemIds = mode === "items" ? parseItemIds(itemIdsText) : [];
    const problems: string[] = [];
    if (mode === "search") {
      if (!seller.trim()) problems.push("Supplier eBay username is required.");
      if (!keyword.trim()) problems.push("Keyword is required.");
    } else {
      if (itemIds.length === 0)
        problems.push("Paste at least one eBay item number (or listing URL).");
      if (itemIds.length > 200)
        problems.push("Up to 200 item numbers per run.");
    }
    if (!/^[^,]+,\s*[A-Za-z]{2}$/.test(location.trim()))
      problems.push('Location must be "City,ST" — e.g. Miami,FL');
    if (!/^\d{5}$/.test(postal.trim()))
      problems.push("ZIP must be 5 digits.");
    if (problems.length) {
      setError(problems.join(" "));
      return;
    }

    const { data: sessionData } = await supabaseBrowser.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setError("Your session expired — please log in again.");
      router.push("/login");
      return;
    }

    setRunning(true);
    try {
      const res = await fetch("/api/process-listings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...(mode === "items"
            ? { item_ids: itemIds }
            : {
                seller: seller.trim(),
                keyword: keyword.trim(),
                min_price: minPrice ? parseFloat(minPrice) : null,
                max_price: maxPrice ? parseFloat(maxPrice) : null,
                condition,
                max_items: parseInt(maxItems) || 25,
              }),
          quantity: parseInt(quantity) || 1,
          location: location.trim(),
          postal: postal.trim(),
          site_id: siteId,
          pricing: Object.fromEntries(
            Object.entries(pricing).map(([k, v]) => [k, parseFloat(v) || 0])
          ),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Generation failed. Please try again.");
      } else {
        setResult(data);
        if (data.status === "success") {
          showToast(`${data.rows} listing${data.rows === 1 ? "" : "s"} generated`);
        }
      }
    } catch {
      setError("Network error — is the API reachable?");
    } finally {
      setRunning(false);
    }
  }

  function download(file?: CsvFile) {
    if (!file?.content || !file.filename) return;
    const blob = new Blob([file.content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <div className="tool-layout">
        {/* ── Sidebar: configuration ── */}
        <aside className="tool-sidebar card card-bordered" style={{ padding: "1.5rem" }}>
          <p className="side-h">Source</p>
          <div className="field-row" role="tablist" aria-label="Item source">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "search"}
              className={`btn btn-sm ${mode === "search" ? "btn-primary" : "btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setMode("search")}
            >
              Search a seller
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "items"}
              className={`btn btn-sm ${mode === "items" ? "btn-primary" : "btn-secondary"}`}
              style={{ flex: 1 }}
              onClick={() => setMode("items")}
            >
              Item numbers
            </button>
          </div>
          <div className="field">
            <label>Marketplace site</label>
            <select value={siteId} onChange={(e) => setSiteId(e.target.value)}>
              <option value="US">eBay US (general)</option>
              <option value="eBayMotors">eBay Motors (auto parts)</option>
            </select>
          </div>

          {mode === "search" ? (
            <>
              <p className="side-h">Supplier &amp; search</p>
              <div className="field">
                <label>eBay seller username</label>
                <input
                  value={seller}
                  onChange={(e) => setSeller(e.target.value)}
                  placeholder="e.g. some-wholesale-seller"
                />
              </div>
              <div className="field">
                <label>Keyword</label>
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g. wireless charger"
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Min $</label>
                  <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Any" inputMode="decimal" />
                </div>
                <div className="field">
                  <label>Max $</label>
                  <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" inputMode="decimal" />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Condition</label>
                  <select value={condition} onChange={(e) => setCondition(e.target.value)}>
                    <option value="ANY">Any</option>
                    <option value="NEW">New</option>
                    <option value="USED">Used</option>
                  </select>
                </div>
                <div className="field">
                  <label>Max items</label>
                  <input value={maxItems} onChange={(e) => setMaxItems(e.target.value)} inputMode="numeric" />
                </div>
              </div>
            </>
          ) : (
            <>
              <p className="side-h">Item numbers</p>
              <div className="field">
                <label>eBay item numbers or listing URLs</label>
                <textarea
                  value={itemIdsText}
                  onChange={(e) => setItemIdsText(e.target.value)}
                  placeholder={"One per line — numbers or full listing links:\n234567890123\nhttps://www.ebay.com/itm/234567890124"}
                  rows={7}
                  style={{ resize: "vertical", fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "0.82rem" }}
                />
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "-0.4rem", marginBottom: "0.75rem" }}>
                {parseItemIds(itemIdsText).length} item number{parseItemIds(itemIdsText).length === 1 ? "" : "s"} detected · max 200 per run.
                Lists exactly these items — any seller, no search.
              </p>
            </>
          )}

          <p className="side-h">Listing details</p>
          <div className="field-row">
            <div className="field">
              <label>Location (City,ST)</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Miami,FL" />
            </div>
            <div className="field">
              <label>ZIP</label>
              <input value={postal} onChange={(e) => setPostal(e.target.value)} placeholder="33101" inputMode="numeric" />
            </div>
          </div>
          <div className="field">
            <label>Quantity per listing</label>
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" />
          </div>

          <button
            type="button"
            className="side-h"
            aria-expanded={showPricing}
            onClick={() => setShowPricing(!showPricing)}
            style={{ cursor: "pointer", background: "none", border: "none", padding: 0, width: "100%", textAlign: "left", font: "inherit", color: "inherit" }}
          >
            Pricing formula {showPricing ? "▾" : "▸"}
          </button>
          {showPricing && (
            <>
              <div className="field-row">
                <div className="field">
                  <label>Source buffer ×</label>
                  <input value={pricing.source_buffer} onChange={(e) => setP("source_buffer", e.target.value)} inputMode="decimal" />
                </div>
                <div className="field">
                  <label>Offset $</label>
                  <input value={pricing.price_offset} onChange={(e) => setP("price_offset", e.target.value)} inputMode="decimal" />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Marketplace fee</label>
                  <input value={pricing.marketplace_fee} onChange={(e) => setP("marketplace_fee", e.target.value)} inputMode="decimal" />
                </div>
                <div className="field">
                  <label>Ad rate</label>
                  <input value={pricing.ad_rate} onChange={(e) => setP("ad_rate", e.target.value)} inputMode="decimal" />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Other deduction</label>
                  <input value={pricing.other_deduction} onChange={(e) => setP("other_deduction", e.target.value)} inputMode="decimal" />
                </div>
                <div className="field">
                  <label>Target profit</label>
                  <input value={pricing.target_profit} onChange={(e) => setP("target_profit", e.target.value)} inputMode="decimal" />
                </div>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                Preview: $10 source → <strong style={{ color: "var(--accent)" }}>${previewPrice(10)}</strong> list
              </p>
            </>
          )}

          <button
            className="btn btn-primary btn-lg"
            style={{ width: "100%", marginTop: "1rem" }}
            onClick={generate}
            disabled={running}
          >
            {running ? (
              <>
                <span className="spinner" />
                Generating…
              </>
            ) : (
              "Generate listings"
            )}
          </button>
        </aside>

        {/* ── Main: results ── */}
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
            <h1 className="h2" style={{ fontSize: "1.6rem" }}>Listing generator</h1>
            <span className={`status-pill ${error ? "err" : "ok"}`}>
              ● {running ? "Working…" : error ? "Error" : "Ready"}
            </span>
          </div>

          {error && <div className="alert err">{error}</div>}

          {!result && !error && !running && (
            <div className="alert info">
              Set your supplier and search options on the left, then hit{" "}
              <strong>Generate listings</strong>. Results and your download
              links will appear here. Typical run: 1–4 minutes depending on
              item count.
            </div>
          )}

          {running && (
            <div className="alert info">
              {mode === "items"
                ? `Fetching ${parseItemIds(itemIdsText).length} item number${parseItemIds(itemIdsText).length === 1 ? "" : "s"}… applying your pricing, building CSVs. Hang tight.`
                : `Searching ${seller || "supplier"} for “${keyword}”… fetching item details, applying your pricing, building CSVs. Hang tight.`}
            </div>
          )}

          {result?.status === "empty" && (
            <div className="alert info">{result.message}</div>
          )}

          {result?.status === "success" && (
            <>
              <div className="stat-grid">
                <div className="stat">
                  <div className="stat-num">{result.rows}</div>
                  <p className="stat-label">Listings built</p>
                </div>
                <div className="stat">
                  <div className="stat-num">
                    ${(result.total_value ?? 0).toLocaleString()}
                  </div>
                  <p className="stat-label">Total list value</p>
                </div>
                <div className="stat">
                  <div className="stat-num" style={{ fontSize: "1.15rem", paddingTop: "0.4rem" }}>
                    {result.keyword}
                  </div>
                  <p className="stat-label">Keyword</p>
                </div>
                <div className="stat">
                  <div className="stat-num" style={{ fontSize: "1.15rem", paddingTop: "0.4rem" }}>
                    {result.supplier}
                  </div>
                  <p className="stat-label">Supplier</p>
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "1.5rem" }}>
                <button className="btn btn-primary btn-lg" onClick={() => download(result.ebay_csv)}>
                  Download eBay CSV
                </button>
                <button className="btn btn-secondary btn-lg" onClick={() => download(result.tracking_csv)}>
                  Download tracking CSV
                </button>
              </div>

              <div className="alert info">
                <strong>Next:</strong> go to ebay.com/sh/reports/uploads and
                upload the eBay CSV. Then keep the tracking CSV for your
                records — sync it later with eBay&apos;s result file.
              </div>
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
