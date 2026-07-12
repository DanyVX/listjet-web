"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { showToast } from "@/components/ToastHost";
import { pushNotification } from "@/lib/notifications";
import { useAutosave } from "@/lib/useAutosave";
import { useGenerationStream, type CsvFile } from "@/lib/useGenerationStream";
import ProcessingPipeline from "@/components/pipeline/ProcessingPipeline";
import ValidationPanel from "@/components/pipeline/ValidationPanel";
import SmartError from "@/components/pipeline/SmartError";
import SuccessScreen from "@/components/pipeline/SuccessScreen";
import ListingsTable from "@/components/pipeline/ListingsTable";
import PricingControls, { DEFAULT_BULK, applyBulkPreview, type BulkPricingSettings } from "@/components/pipeline/PricingControls";
import EmptyState from "@/components/EmptyState";
import Tooltip from "@/components/Tooltip";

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

type FormSnapshot = {
  mode: "search" | "items";
  seller: string;
  keyword: string;
  minPrice: string;
  maxPrice: string;
  condition: string;
  quantity: string;
  maxItems: string;
  location: string;
  postal: string;
  siteId: string;
  pricing: typeof DEFAULT_PRICING;
};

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
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [lockedItems, setLockedItems] = useState<Set<string>>(new Set());

  // pricing controls
  const [pricingMode, setPricingMode] = useState<"automatic" | "manual">("automatic");
  const [bulk, setBulk] = useState<BulkPricingSettings>(DEFAULT_BULK);

  const [error, setError] = useState("");
  const [focusedRow, setFocusedRow] = useState<number | null>(null);
  const { state, start, cancel } = useGenerationStream();

  // ── Autosave: form drafts survive a crashed tab / accidental refresh ──
  const snapshot: FormSnapshot = {
    mode, seller, keyword, minPrice, maxPrice, condition, quantity, maxItems, location, postal, siteId, pricing,
  };
  const { restored, restoredAt, clear: clearAutosave, dismissRestored } = useAutosave<FormSnapshot>("lj_tool_draft_v1", snapshot);
  const [restoreBannerDismissed, setRestoreBannerDismissed] = useState(false);

  function applyRestored() {
    if (!restored) return;
    setMode(restored.mode);
    setSeller(restored.seller);
    setKeyword(restored.keyword);
    setMinPrice(restored.minPrice);
    setMaxPrice(restored.maxPrice);
    setCondition(restored.condition);
    setQuantity(restored.quantity);
    setMaxItems(restored.maxItems);
    setLocation(restored.location);
    setPostal(restored.postal);
    setSiteId(restored.siteId);
    setPricing(restored.pricing);
    dismissRestored();
    setRestoreBannerDismissed(true);
    showToast("Restored your previous session.", "info");
  }

  useEffect(() => {
    if (pricingMode === "manual" && mode !== "items") {
      setPricingMode("automatic");
    }
  }, [mode, pricingMode]);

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

  function toggleLock(id: string) {
    setLockedItems((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function generate() {
    setError("");
    setFocusedRow(null);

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

    const bulkAdjustPct = parseFloat(bulk.bulkAdjustPct);
    const priceFloor = parseFloat(bulk.priceFloor);
    const priceCeiling = parseFloat(bulk.priceCeiling);

    const payload: Record<string, unknown> = {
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
      pricing: Object.fromEntries(Object.entries(pricing).map(([k, v]) => [k, parseFloat(v) || 0])),
      pricing_mode: pricingMode,
      round_99: bulk.round99,
    };
    if (mode === "items" && pricingMode === "manual") {
      payload.manual_prices = Object.fromEntries(
        readyItems.map((q) => [
          q.id,
          parseFloat(manualPrices[q.id] ?? previewPrice(parseFloat(q.price || "0"))) || 0,
        ])
      );
    }
    if (!Number.isNaN(bulkAdjustPct)) payload.bulk_adjust_pct = bulkAdjustPct;
    if (!Number.isNaN(priceFloor)) payload.price_floor = priceFloor;
    if (!Number.isNaN(priceCeiling)) payload.price_ceiling = priceCeiling;
    if (lockedItems.size > 0) payload.locked_items = [...lockedItems];

    await start(payload, token);
  }

  // React to terminal states from the stream (success/empty/error) to fire
  // toasts + notification history, and clear the session on success.
  useEffect(() => {
    if (state.result?.status === "success") {
      const v = state.result.validation;
      showToast(`${state.result.rows} listing${state.result.rows === 1 ? "" : "s"} generated`);
      pushNotification(
        "export",
        `Exported ${state.result.rows} listing${state.result.rows === 1 ? "" : "s"}`,
        `${state.result.keyword} · ${state.result.supplier}`
      );
      if (v && v.critical_count + v.warning_count > 0) {
        pushNotification(
          "validation",
          `${v.critical_count} critical, ${v.warning_count} warning issue(s) found`,
          `Upload readiness score: ${v.score}/100`
        );
      }
      recordRun(state.result);
      if (mode === "items") {
        setSessionActive(false);
        setQueue([]);
        setManualPrices({});
        setLockedItems(new Set());
      }
      clearAutosave();
    } else if (state.result?.status === "empty") {
      showToast(state.result.message || "No new items.", "info");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.result]);

  useEffect(() => {
    if (state.error) {
      pushNotification("error", "Generation failed", state.error.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.error]);

  async function recordRun(result: NonNullable<typeof state.result>) {
    if (result.status !== "success") return;
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const userId = s.session?.user.id;
      if (!userId) return;
      await supabaseBrowser.from("generation_runs").insert({
        user_id: userId,
        keyword: result.keyword ?? null,
        supplier: result.supplier ?? null,
        rows: result.rows ?? 0,
        warning_count: result.validation?.warning_count ?? 0,
        critical_count: result.validation?.critical_count ?? 0,
        csv_size_bytes: result.ebay_csv?.size_bytes ?? null,
        total_value: result.total_value ?? null,
      });
    } catch {
      // Best-effort — history is a convenience, not load-bearing for the
      // export itself, so a failed write here shouldn't interrupt the user.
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
  const showRestoreBanner = !!restored && !restoreBannerDismissed && !state.running && !state.result;

  const priceSummary = mode === "items" && readyItems.length > 0
    ? readyItems.reduce((sum, q) => {
        const base = pricingMode === "manual"
          ? parseFloat(manualPrices[q.id] ?? previewPrice(parseFloat(q.price || "0"))) || 0
          : parseFloat(previewPrice(parseFloat(q.price || "0"))) || 0;
        return sum + applyBulkPreview(base, bulk, lockedItems.has(q.id));
      }, 0)
    : null;

  const sourceReady = mode === "search" ? seller.trim().length > 0 : readyItems.length > 0;
  const detailsReady = location.trim().length > 0 && postal.trim().length > 0;
  const hasResult = !!state.result;
  const hasIssues = (state.result?.status === "success" && state.result.validation)
    ? state.result.validation.critical_count + state.result.validation.warning_count > 0
    : false;

  // Five persistent stages, always visible — not just during a run — so the
  // user always knows where they are: source → pricing → generate →
  // validate → export. Validation runs automatically as part of a
  // generation, so it completes alongside "Generate"; "Export" is the
  // final state once a result is ready to download.
  const stepNow: 1 | 2 | 3 | 4 | 5 = hasResult
    ? 5
    : state.running || (state.startedAt && !state.result && !state.error)
    ? 3
    : sourceReady && detailsReady
    ? 2
    : 1;

  const WORKFLOW_STEPS = [
    { n: 1, label: "Source" },
    { n: 2, label: "Pricing" },
    { n: 3, label: "Generate" },
    { n: 4, label: "Validate" },
    { n: 5, label: "Export" },
  ] as const;

  return (
    <AppShell>
      {/* ── Persistent workflow rail — visible from page load through
          export, not only while a run is active ── */}
      <div className="card card-bordered workflow-rail">
        <nav className="step-rail" aria-label="Workflow progress">
          {WORKFLOW_STEPS.map((s, i, arr) => (
            <Fragment key={s.n}>
              <div className={`sr-chip ${stepNow > s.n ? "done" : stepNow === s.n ? "now" : ""}`}>
                <span className="sr-dot">{stepNow > s.n ? "✓" : s.n}</span>
                <span className="sr-label">{s.label}</span>
              </div>
              {i < arr.length - 1 && <span className="sr-line" />}
            </Fragment>
          ))}
        </nav>
        <span className="workflow-rail-meta">
          {hasResult
            ? hasIssues
              ? "Review validation before uploading"
              : "Ready to upload to eBay"
            : state.running
            ? "Generation in progress…"
            : mode === "search"
            ? "Seller search mode"
            : "Single-item mode"}
        </span>
      </div>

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
              disabled={state.running}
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
              disabled={state.running}
            >
              Single items
            </button>
          </div>
          <div className="field">
            <label>
              Marketplace site{" "}
              <Tooltip label="Marketplace site">
                Which eBay category set to build listings for. eBay Motors uses
                auto-parts-specific fields like ConditionID and fitment; general
                eBay covers everything else.
              </Tooltip>
            </label>
            <select value={siteId} onChange={(e) => setSiteId(e.target.value)} disabled={state.running}>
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
                  disabled={state.running}
                />
              </div>
              <div className="field">
                <label>Keyword</label>
                <input
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="e.g. wireless charger"
                  disabled={state.running}
                />
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Min $</label>
                  <input value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Any" inputMode="decimal" disabled={state.running} />
                </div>
                <div className="field">
                  <label>Max $</label>
                  <input value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" inputMode="decimal" disabled={state.running} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Condition</label>
                  <select value={condition} onChange={(e) => setCondition(e.target.value)} disabled={state.running}>
                    <option value="ANY">Any</option>
                    <option value="NEW">New</option>
                    <option value="USED">Used</option>
                  </select>
                </div>
                <div className="field">
                  <label>Max items</label>
                  <input value={maxItems} onChange={(e) => setMaxItems(e.target.value)} inputMode="numeric" disabled={state.running} />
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
          <div className="why-caption">
            <b>Why we ask:</b> eBay requires an item location on every listing. We&apos;ll use this exact city, state, and ZIP on all {mode === "search" ? "listings in this batch" : "listings you generate"}.
          </div>
          <div className="field-row">
            <div className="field">
              <label>Location (City,ST)</label>
              <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Miami,FL" disabled={state.running} />
            </div>
            <div className="field">
              <label>ZIP</label>
              <input value={postal} onChange={(e) => setPostal(e.target.value)} placeholder="33101" inputMode="numeric" disabled={state.running} />
            </div>
          </div>
          <div className="field">
            <label>Quantity per listing</label>
            <input value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" disabled={state.running} />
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
              <div className="why-caption">
                <b>Why we ask:</b> your target profit and eBay&apos;s fees both affect the final list price — the preview below updates live so nothing is a surprise later.
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Source buffer ×</label>
                  <input value={pricing.source_buffer} onChange={(e) => setP("source_buffer", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
                <div className="field">
                  <label>Offset $</label>
                  <input value={pricing.price_offset} onChange={(e) => setP("price_offset", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Marketplace fee</label>
                  <input value={pricing.marketplace_fee} onChange={(e) => setP("marketplace_fee", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
                <div className="field">
                  <label>Ad rate</label>
                  <input value={pricing.ad_rate} onChange={(e) => setP("ad_rate", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
              </div>
              <div className="field-row">
                <div className="field">
                  <label>Other deduction</label>
                  <input value={pricing.other_deduction} onChange={(e) => setP("other_deduction", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
                <div className="field">
                  <label>Target profit</label>
                  <input value={pricing.target_profit} onChange={(e) => setP("target_profit", e.target.value)} inputMode="decimal" disabled={state.running} />
                </div>
              </div>
              <p style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginBottom: "0.5rem" }}>
                Preview: $10 source → <strong className="mono" style={{ color: "var(--accent)" }}>${previewPrice(10)}</strong> list
              </p>
            </>
          )}

          <PricingControls
            pricingMode={pricingMode}
            onPricingModeChange={setPricingMode}
            manualAllowed={mode === "items"}
            bulk={bulk}
            onBulkChange={setBulk}
          />

          {priceSummary !== null && (
            <div className="pricing-summary-row">
              <span>{readyItems.length} item{readyItems.length === 1 ? "" : "s"}, est. total</span>
              <strong className="mono">${priceSummary.toFixed(2)}</strong>
            </div>
          )}

          {mode === "search" ? (
            <button
              className="btn btn-primary btn-lg"
              style={{ width: "100%", marginTop: "1rem" }}
              onClick={generate}
              disabled={state.running}
            >
              {state.running ? (<><span className="spinner" />Generating…</>) : "Generate listings"}
            </button>
          ) : !sessionActive ? (
            <button
              className="btn btn-primary btn-lg"
              style={{ width: "100%", marginTop: "1rem" }}
              onClick={startSession}
              disabled={state.running}
            >
              Start adding items
            </button>
          ) : (
            <>
              <button
                className="btn btn-primary btn-lg"
                style={{ width: "100%", marginTop: "1rem" }}
                onClick={generate}
                disabled={state.running || readyItems.length === 0 || checkingCount > 0}
              >
                {state.running
                  ? (<><span className="spinner" />Generating…</>)
                  : checkingCount > 0
                  ? `Checking ${checkingCount} item${checkingCount === 1 ? "" : "s"}…`
                  : `Stop & generate CSV (${readyItems.length})`}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                style={{ width: "100%", marginTop: "0.5rem" }}
                onClick={cancelSession}
                disabled={state.running}
              >
                Cancel session
              </button>
            </>
          )}
          {state.running && (
            <button
              className="btn btn-secondary btn-sm"
              style={{ width: "100%", marginTop: "0.5rem" }}
              onClick={cancel}
            >
              Cancel generation
            </button>
          )}
        </aside>

        {/* ── Main: session / results ── */}
        <section>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", flexWrap: "wrap", gap: "0.75rem" }}>
            <h1 className="text-h1">Listing generator</h1>
            <span className={`status-pill ${error || state.error ? "err" : "ok"}`}>
              ● {state.running ? "Working…" : error || state.error ? "Error" : itemSession ? "Adding items" : "Ready"}
            </span>
          </div>

          {showRestoreBanner && (
            <div className="alert info" style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
              <span>
                We found a saved draft from {restoredAt ? new Date(restoredAt).toLocaleString() : "earlier"} — restore it?
              </span>
              <span style={{ display: "flex", gap: "0.5rem" }}>
                <button className="btn btn-sm btn-primary" onClick={applyRestored}>Restore</button>
                <button className="btn btn-sm btn-secondary" onClick={() => { dismissRestored(); setRestoreBannerDismissed(true); }}>Dismiss</button>
              </span>
            </div>
          )}

          {error && <div className="alert err">{error}</div>}

          {!state.result && !state.error && !error && !state.running && !itemSession && (
            <EmptyState
              title="Build your first batch of listings"
              description="Search a supplier's eBay inventory by keyword, or add specific item numbers one at a time. ListJet prices, dedupes, and writes eBay-upload-ready CSVs — with a live validation report before you export."
              actionLabel={mode === "search" ? "Fill in the supplier & keyword on the left" : "Start adding items on the left"}
            />
          )}

          {itemSession && !state.running && !state.result && (
            <div className="queue-panel card card-bordered">
              <div className="queue-add-row">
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
                <div className="queue-list">
                  {queue.map((q) => (
                    <div key={q.id} className={`queue-row ${q.status === "error" || q.alreadyListed ? "is-muted" : ""}`}>
                      <span className={`queue-status-cell ${q.status === "ok" ? (q.alreadyListed ? "warn" : "ok") : q.status === "error" ? "err" : ""}`}>
                        {q.status === "checking" ? <span className="pipeline-active-ico" /> : q.status === "ok" ? (q.alreadyListed ? "⚠" : "✓") : "✕"}
                      </span>
                      <span className="queue-id mono">{q.id}</span>
                      <span className="queue-title">
                        {q.status === "checking" && "Checking…"}
                        {q.status === "ok" && (
                          <>
                            {q.title}
                            {q.alreadyListed && <em style={{ color: "var(--warning)" }}> — already listed before, will be skipped</em>}
                          </>
                        )}
                        {q.status === "error" && <em style={{ color: "var(--error)" }}>{q.error}</em>}
                      </span>
                      {q.status === "ok" && !q.alreadyListed && pricingMode === "manual" ? (
                        <input
                          className="queue-price-input mono"
                          value={manualPrices[q.id] ?? previewPrice(parseFloat(q.price || "0"))}
                          onChange={(e) => setManualPrices((m) => ({ ...m, [q.id]: e.target.value }))}
                          inputMode="decimal"
                        />
                      ) : (
                        q.status === "ok" && q.price && (
                          <span className="queue-price mono">${previewPrice(parseFloat(q.price))}</span>
                        )
                      )}
                      {q.status === "ok" && !q.alreadyListed && (
                        <button
                          type="button"
                          className="icon-btn"
                          aria-label={lockedItems.has(q.id) ? `Unlock price for ${q.id}` : `Lock price for ${q.id}`}
                          title="Exclude from bulk price adjustments"
                          onClick={() => toggleLock(q.id)}
                          style={{ flex: "0 0 auto", fontSize: "0.8rem", opacity: lockedItems.has(q.id) ? 1 : 0.4 }}
                        >
                          {lockedItems.has(q.id) ? "🔒" : "🔓"}
                        </button>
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
                  <p className="queue-footer">
                    {readyItems.length} of {queue.length} ready · max {MAX_SESSION_ITEMS} per run.
                    Hit <strong>Stop &amp; generate CSV</strong> on the left when you&apos;re done.
                  </p>
                </div>
              )}

              {queue.length === 0 && (
                <p className="queue-empty-hint">
                  Paste an eBay item number (the 9–19 digit number in a listing&apos;s
                  URL) or the full listing link. You can also paste several at once.
                </p>
              )}
            </div>
          )}

          {(state.running || (state.startedAt && !state.result && !state.error)) && (
            <ProcessingPipeline state={state} />
          )}

          {state.error && <SmartError info={state.error} onRetry={generate} />}

          {state.result?.status === "empty" && (
            <div className="alert info">{state.result.message}</div>
          )}

          {state.result?.status === "success" && (
            <>
              <SuccessScreen
                result={state.result}
                state={state}
                onDownloadEbay={() => download(state.result?.ebay_csv)}
                onDownloadTracking={() => download(state.result?.tracking_csv)}
              />
              {state.result.validation && (
                <ValidationPanel validation={state.result.validation} onNavigateToRow={setFocusedRow} />
              )}
              {state.result.listings && (
                <ListingsTable listings={state.result.listings} focusedRow={focusedRow} />
              )}
            </>
          )}
        </section>
      </div>
    </AppShell>
  );
}
