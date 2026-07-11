"use client";

import { useState } from "react";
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

// One entry in the single-item session queue. "checking" while the preview
// lookup is in flight; "ok" items are what gets generated on Stop.
type QueueItem = {
  id: string;
  status: "checking" | "ok" | "error";
  title?: string;
  price?: string;
  seller?: string;
  alreadyListed?: boolean;
  error?: string;
};

const DEFAULT_PRICING = {
  source_buffer: "1.00",
  price_offset: "0.30",
  ad_rate: "0.00",
  marketplace_fee: "0.1325",
  other_deduction: "0.00",
  target_profit: "0.15",
};

const MAX_SESSION_ITEMS = 200;

export default function Tool() {
  const router = useRouter();

  // form state
  const [mode, setMode] = useState<"search" | "items">("search");
  const [seller, setSeller] = useState("");
  const [keyword, setKeyword] = useState("");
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

  // single-item session state
  const [sessionActive, setSessionActive] = useState(false);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [itemInput, setItemInput] = useState("");

  // run state
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<ApiResult | null>(null);

  const readyItems = queue.filter((q) => q.status === "ok" && !q.alreadyListed);
  const checkingCount = queue.filter((q) => q.status === "checking").length;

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

  async function getToken(): Promise<string | null> {
    const { data: sessionData } = await supabaseBrowser.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setError("Your session expired — please log in again.");
      router.push("/login");
      return null;
    }
    return token;
  }

  function startSession() {
    setError("");
    setResult(null);
    setQueue([]);
    setItemInput("");
    setSessionActive(true);
  }

  function cancelSession() {
    setSessionActive(false);
    setQueue([]);
    setItemInput("");
  }

  // Look up one item and update its queue entry with what we found.
  async function previewOne(id: string, token: string) {
    try {
      const res = await fetch("/api/preview-item", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ item_id: id }),
      });
      const data = await res.json().catch(() => ({}));
      setQueue((q) =>
        q.map((entry) => {
          if (entry.id !== id) return entry;
          if (!res.ok) return { ...entry, status: "error", error: data.error || "Lookup failed — try again." };
          if (!data.ok) return { ...entry, status: "error", error: data.error || "Item not found." };
          return {
            ...entry,
            status: "ok",
            title: data.title,
            price: data.price,
            seller: data.seller,
            alreadyListed: !!data.already_listed,
          };
        })
      );
    } catch {
      setQueue((q) =>
        q.map((entry) =>
          entry.id === id ? { ...entry, status: "error" as const, error: "Network error — try again." } : entry
        )
      );
    }
  }

  // Add whatever the user typed/pasted: bare numbers, listing URLs, or a
  // whole list of either — every 9-19 digit run is treated as an item number.
  async function addItems() {
    const ids = [...new Set(itemInput.match(/\d{9,19}/g) ?? [])];
    if (ids.length === 0) {
      showToast("No item number found — paste the 9-19 digit number or the listing URL.", "error");
      return;
    }
    const existing = new Set(queue.map((q) => q.id));
    const fresh = ids.filter((id) => !existing.has(id));
    if (fresh.length === 0) {
      showToast("Already in your list.", "info");
      setItemInput("");
      return;
    }
    if (queue.length + fresh.length > MAX_SESSION_ITEMS) {
      showToast(`Max ${MAX_SESSION_ITEMS} items per run — generate this batch first.`, "error");
      return;
    }
    const token = await getToken();
    if (!token) return;

    setItemInput("");
    setQueue((q) => [...q, ...fresh.map((id) => ({ id, status: "checking" as const }))]);
    fresh.forEach((id) => previewOne(id, token));
  }

  function removeItem(id: string) {
    setQueue((q) => q.filter((entry) => entry.id !== id));
  }

  async function generate() {
    setError("");
    setResult(null);

    const itemIds = readyItems.map((q) => q.id);
    const problems: string[] = [];
    if (mode === "search") {
      if (!seller.trim()) problems.push("Supplier eBay username is required.");
      if (!keyword.trim()) problems.push("Keyword is required.");
    } else {
      if (itemIds.length === 0) problems.push("Add at least one valid item number first.");
    }
    if (!/^[^,]+,\s*[A-Za-z]{2}$/.test(location.trim()))
      problems.push('Location must be "City,ST" — e.g. Miami,FL');
    if (!/^\d{5}$/.test(postal.trim()))
      problems.push("ZIP must be 5 digits.");
    if (problems.length) {
      setError(problems.join(" "));
      return;
    }

    const token = await getToken();
    if (!token) return;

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
          if (mode === "items") {
            // Session complete — the CSV is the deliverable.
            setSessionActive(false);
            setQueue([]);
          }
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

  const itemSession = mode === "items" && sessionActive;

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
              Single items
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
              <p className="side-h">Single items</p>
              <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", lineHeight: 1.55, marginBottom: "0.9rem" }}>
                Add eBay item numbers one at a time — from any seller, no
                search. Each one is checked as you add it. When you&apos;re done,
                stop the session to generate one CSV with everything.
              </p>
              {sessionActive && (
                <div className="alert info" style={{ padding: "0.6rem 0.8rem", fontSize: "0.82rem", marginBottom: "0.9rem" }}>
                  Session active — {readyItems.length} item{readyItems.length === 1 ? "" : "s"} ready
                  {checkingCount > 0 ? `, ${checkingCount} checking…` : ""}
                </div>
              )}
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

          {mode === "search" ? (
            <button
              className="btn btn-primary btn-lg"
              style={{ width: "100%", marginTop: "1rem" }}
              onClick={generate}
              disabled={running}
            >
              {running ? (<><span className="spinner" />Generating…</>) : "Generate listings"}
            </button>
          ) : !sessionActive ? (
            <button
              className="btn btn-primary btn-lg"
              style={{ width: "100%", marginTop: "1rem" }}
              onClick={startSession}
              disabled={running}
            >
              Start adding items
            </button>
          ) : (
            <>
              <button
                className="btn btn-primary btn-lg"
                style={{ width: "100%", marginTop: "1rem" }}
                onClick={generate}
                disabled={running || readyItems.length === 0 || checkingCount > 0}
              >
                {running
                  ? (<><span className="spinner" />Generating…</>)
                  : checkingCount > 0
                  ? `Checking ${checkingCount} item${checkingCount === 1 ? "" : "s"}…`
                  : `Stop & generate CSV (${readyItems.length})`}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                style={{ width: "100%", marginTop: "0.5rem" }}
                onClick={cancelSession}
                disabled={running}
              >
                Cancel session
              </button>
            </>
          )}
        </aside>

        {/* ── Main: session / results ── */}
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
            <h1 className="h2" style={{ fontSize: "1.6rem" }}>Listing generator</h1>
            <span className={`status-pill ${error ? "err" : "ok"}`}>
              ● {running ? "Working…" : error ? "Error" : itemSession ? "Adding items" : "Ready"}
            </span>
          </div>

          {error && <div className="alert err">{error}</div>}

          {!result && !error && !running && !itemSession && (
            <div className="alert info">
              Two ways to build listings: <strong>Search a seller</strong> to
              pull items from a supplier&apos;s inventory by keyword, or{" "}
              <strong>Single items</strong> to add specific eBay item numbers
              one at a time and generate a CSV when you stop. Pick a source on
              the left to begin.
            </div>
          )}

          {running && (
            <div className="alert info">
              {mode === "items"
                ? `Generating CSV from ${readyItems.length} item${readyItems.length === 1 ? "" : "s"}… applying your pricing, building listings. Hang tight.`
                : `Searching ${seller || "supplier"} for “${keyword}”… fetching item details, applying your pricing, building CSVs. Hang tight.`}
            </div>
          )}

          {/* ── Single-item session panel ── */}
          {itemSession && !running && (
            <div className="card card-bordered" style={{ padding: "1.25rem", marginBottom: "1.5rem" }}>
              <div style={{ display: "flex", gap: "0.6rem", marginBottom: queue.length ? "1rem" : 0 }}>
                <input
                  value={itemInput}
                  onChange={(e) => setItemInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItems(); } }}
                  placeholder="Item number or listing URL — press Enter to add"
                  style={{ flex: 1 }}
                  autoFocus
                />
                <button className="btn btn-primary" onClick={addItems}>Add</button>
              </div>

              {queue.length > 0 && (
                <div>
                  {queue.map((q, i) => (
                    <div
                      key={q.id}
                      style={{
                        display: "flex", alignItems: "center", gap: "0.7rem",
                        padding: "0.55rem 0.2rem",
                        borderTop: i === 0 ? "none" : "1px solid var(--border, rgba(128,128,128,0.15))",
                        fontSize: "0.86rem",
                        opacity: q.status === "error" || q.alreadyListed ? 0.65 : 1,
                      }}
                    >
                      <span style={{ flex: "0 0 auto", width: "1.1rem", textAlign: "center" }}>
                        {q.status === "checking" ? <span className="spinner" /> : q.status === "ok" ? (q.alreadyListed ? "⚠" : "✓") : "✕"}
                      </span>
                      <span style={{ flex: "0 0 auto", fontFamily: "var(--font-jetbrains-mono, monospace)", fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                        {q.id}
                      </span>
                      <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {q.status === "checking" && "Checking…"}
                        {q.status === "ok" && (
                          <>
                            {q.title}
                            {q.alreadyListed && <em style={{ color: "var(--warning, #b45309)" }}> — already listed before, will be skipped</em>}
                          </>
                        )}
                        {q.status === "error" && <em style={{ color: "var(--error)" }}>{q.error}</em>}
                      </span>
                      {q.status === "ok" && q.price && (
                        <span style={{ flex: "0 0 auto", fontWeight: 600 }}>${q.price}</span>
                      )}
                      <button
                        className="icon-btn"
                        aria-label={`Remove ${q.id}`}
                        onClick={() => removeItem(q.id)}
                        style={{ flex: "0 0 auto", fontSize: "0.8rem" }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "0.75rem" }}>
                    {readyItems.length} of {queue.length} ready · max {MAX_SESSION_ITEMS} per run.
                    Hit <strong>Stop &amp; generate CSV</strong> on the left when you&apos;re done.
                  </p>
                </div>
              )}

              {queue.length === 0 && (
                <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginTop: "0.75rem", marginBottom: 0 }}>
                  Paste an eBay item number (the 9–19 digit number in a listing&apos;s
                  URL) or the full listing link. You can also paste several at once.
                </p>
              )}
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
