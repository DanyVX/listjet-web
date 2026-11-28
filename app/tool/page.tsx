"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import Tooltip from "@/components/Tooltip";
import { showToast } from "@/components/ToastHost";
import { pushNotification } from "@/lib/notifications";
import { useAutosave } from "@/lib/useAutosave";
import FirstRunGuide from "@/components/FirstRunGuide";
import { track } from "@/lib/analytics";
import { useGenerationStream, type CsvFile } from "@/lib/useGenerationStream";
import { useGenerationJob } from "@/lib/useGenerationJob";
import { nextTabIndex } from "@/lib/tab-navigation";
import { nextWorkflowStage, type WorkflowStage } from "@/lib/workflow";
import { getExportEligibility } from "@/lib/export-eligibility";
import { formatStoreCurrency } from "@/lib/currency";
import { applyColumnEdits } from "@/lib/csv";
import ProcessingPipeline from "@/components/pipeline/ProcessingPipeline";
import ValidationPanel from "@/components/pipeline/ValidationPanel";
import SmartError from "@/components/pipeline/SmartError";
import SuccessScreen from "@/components/pipeline/SuccessScreen";
import ListingsTable from "@/components/pipeline/ListingsTable";
import PricingControls, { DEFAULT_BULK, applyBulkPreview, type BulkPricingSettings } from "@/components/pipeline/PricingControls";
import { IconCheck, IconChevronDown, IconLock, IconUnlock, IconX } from "@/components/Icons";
import { STORE_TIERS, categoriesFor, computeEbayFees, effectiveFvfPct } from "@/lib/ebayFees";
import { PLAN_LIMITS, type PlanId } from "@/lib/plans";
import { useStore } from "@/lib/StoreContext";

// A prior processing record from the dedupe registry.
type PriorListing = {
  match_state?: "previewed" | "rejected" | "exported" | "confirmed_uploaded" | "legacy_processed";
  matched_at?: string;
  first_seen?: string;
  our_price?: number;
  ebay_item_num?: string;
};

// One entry in the single-item queue. "checking" while the preview
// lookup is in flight; "ok" items are what gets generated.
type QueueItem = {
  id: string;
  status: "checking" | "ok" | "error";
  title?: string;
  price?: string;
  seller?: string;
  alreadyListed?: boolean;
  priorListing?: PriorListing | null;
  error?: string;
};

// A draft is "empty" (not worth restoring) when the seller hasn't entered any
// of the fields that actually identify a batch. Prevents stale restore prompts
// on a fresh login for a form nobody filled in.
function isEmptySnapshot(s: FormSnapshot): boolean {
  return (
    !s.seller.trim() &&
    !s.keyword.trim() &&
    !s.minPrice.trim() &&
    !s.maxPrice.trim() &&
    !s.location.trim() &&
    !s.postal.trim()
  );
}

/** Describe the prior processing state without implying an eBay upload. */
function formatPriorListing(d: PriorListing): string {
  const labels = {
    previewed: "Previously previewed (export status not verified)",
    rejected: "Previously rejected",
    exported: "Previously exported",
    confirmed_uploaded: "Confirmed uploaded to eBay",
    legacy_processed: "Previously processed (legacy record)",
  };
  const label = labels[d.match_state ?? "legacy_processed"];
  const date = d.matched_at || d.first_seen;
  const parsed = date ? new Date(date) : null;
  return parsed && !Number.isNaN(parsed.getTime()) ? `${label} · ${parsed.toLocaleDateString()}` : label;
}

// Fields whose UI value is a PERCENT but the backend expects a decimal
// (e.g. the user sees "13.6", the API gets 0.136). Everything else
// (multiplier ×, source_buffer ×, price_offset $) is sent as typed.
const PERCENT_FIELDS = ["marketplace_fee", "ad_rate", "other_deduction", "target_profit"] as const;

const DEFAULT_PRICING = {
  // "multiplier": price = source × multiplier (simple default: double it).
  // "formula": manual eBay-calculator style — fees + target profit solve the price.
  // "auto": ListJet solves the price the same way as "formula", then shows
  //         the real profit once the order is placed and the sale settles.
  // Rate fields below are stored as PERCENTS (see PERCENT_FIELDS) so the UI
  // reads "13.6%" not "0.136"; they're divided by 100 before the payload.
  strategy: "multiplier" as "multiplier" | "formula" | "auto",
  multiplier: "2",
  source_buffer: "1.00",
  price_offset: "0.30",
  ad_rate: "0",
  // eBay US final value fee for most categories, published rate as of
  // 2026-07. Was 13.25 here while lib/ebayFees.ts used 13.6 — the tool and
  // the fee calculator disagreed, so a price built here was slightly
  // under-costed against what the calculator told the seller they'd net.
  marketplace_fee: "13.6",
  other_deduction: "0",
  target_profit: "15",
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
  dispatch: string;
  returnsAccepted: boolean;
  returnWithin: string;
  returnPaidBy: "Seller" | "Buyer";
  shippingService: string;
  pricing: typeof DEFAULT_PRICING;
  descTheme: "dark" | "light" | "slate";
  descAccent: string;
  descBg: string;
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

  // Fulfilment: how fast the seller dispatches (eBay handling time) and the
  // return policy stamped on every listing in the batch.
  const [dispatch, setDispatch] = useState("3");
  const [returnsAccepted, setReturnsAccepted] = useState(true);
  const [returnWithin, setReturnWithin] = useState("Days_30");
  const [returnPaidBy, setReturnPaidBy] = useState<"Seller" | "Buyer">("Seller");
  // Blank = use the backend's per-marketplace default (USPSPriority for
  // US, RoyalMail2ndClassStandard for UK — see core/config.py). Left
  // blank rather than pre-filled so nobody sends an unverified default
  // without realizing it — a seller who knows their real eBay shipping
  // service code should paste it in here.
  const [shippingService, setShippingService] = useState("");

  // Which composer tab is showing. The form is one long flow split into
  // tabs so no single screen is overwhelming — all state persists across
  // tabs and Generate works from any of them.
  const [activeTab, setActiveTab] = useState<"source" | "fulfilment" | "pricing" | "design">("source");

  // single-item queue state
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [itemInput, setItemInput] = useState("");
  const [manualPrices, setManualPrices] = useState<Record<string, string>>({});
  const [lockedItems, setLockedItems] = useState<Set<string>>(new Set());
  // Items the user explicitly chose to KEEP even though they were listed
  // before (dedupe would otherwise skip them). Item-number mode: per-row
  // Keep/Skip buttons; search mode: the post-run "include repeats" banner.
  const [keptDuplicates, setKeptDuplicates] = useState<Set<string>>(new Set());

  // pricing controls
  const [pricingMode, setPricingMode] = useState<"automatic" | "manual">("automatic");
  const [bulk, setBulk] = useState<BulkPricingSettings>(DEFAULT_BULK);

  // listing description theme (dark default; optional custom colours)
  const [descTheme, setDescTheme] = useState<"dark" | "light" | "slate">("dark");
  const [descAccent, setDescAccent] = useState("");
  const [descBg, setDescBg] = useState("");

  // Embedded eBay fee/profit calculator (fee-calculator pricing tab). Lets a
  // seller plug in a sale price + shipping + cost and see fees / net profit
  // without leaving ListJet, using the same fee rates set above.
  // Self-contained state for the eBay fee & profit calculator sub-tab. Category
  // + store tier drive the final value fee (so no raw decimals to type);
  // international adds 1.65%. This is a scratchpad — none of it is sent with a
  // generation, so it's deliberately not part of the autosave snapshot.
  const [calc, setCalc] = useState({
    price: "",
    shipCharged: "0",
    shipCost: "0",
    itemCost: "",
    category: "standard",
    storeTier: "none",
    international: false,
    adRatePct: "0",
    customFvf: "13.6",
  });
  // The Pricing tab is itself split into sub-tabs so each concern (the
  // strategy, batch-wide adjustments, the fee calculator) is its own
  // focused panel instead of one long scroll.
  const [pricingTab, setPricingTab] = useState<"strategy" | "bulk" | "calculator">("strategy");
  // Advanced fee inputs (promoted listings, other deductions, cost buffer,
  // fixed fee) stay collapsed so the Profit mode leads with just the two
  // numbers a seller actually thinks about.
  const [advFeesOpen, setAdvFeesOpen] = useState(false);

  const [error, setError] = useState("");
  const [focusedRow, setFocusedRow] = useState<number | null>(null);
  // SKU → edited title. Lives here (not in ListingsTable) so both the table
  // and the row preview modal share one set of edits, and download() can
  // rewrite the CSV before it's saved to disk.
  const [titleEdits, setTitleEdits] = useState<Record<string, string>>({});
  // recordRun() used to fire the instant generation succeeded — before the
  // preview table (where titles get edited) even rendered — so every saved
  // record (Listings history, Inventory, the re-downloadable CSV copy in
  // Storage) permanently kept the pre-edit title even though the user's
  // own download reflected their edit. Now recordRun() fires on the first
  // download/finalize action instead, using whatever's in titleEdits at
  // that moment. This ref just makes that a one-time action per run — a
  // second download button click (tracking CSV after eBay CSV, or vice
  // versa) shouldn't insert duplicate history rows.
  const recordedRef = useRef(false);
  // A generation now lands on a *review* screen, not a finished export.
  // The CSV is only committed — saved to history/Inventory/Storage and
  // offered for download — once the user presses "Generate CSV". Until
  // then a title edit is still freely changeable, which is the whole
  // point of the review step.
  const [workflow, setWorkflow] = useState<WorkflowStage>("idle");
  const exported = workflow === "csv_prepared" || workflow === "csv_downloaded" || workflow === "confirmed_uploaded";
  const [syncError, setSyncError] = useState("");
  // Two transports, one UI. Jobs are the default: they have no request
  // timeout ceiling (Vercel's 300s limit killed large runs and isn't ours
  // to raise) and survive the tab closing. The old SSE stream is kept
  // behind the flag as a fallback — set NEXT_PUBLIC_GENERATION_MODE=stream
  // to switch back without a deploy of new code.
  //
  // Both hooks are called unconditionally: React requires a stable hook
  // order, so branching the CALL would break the rules of hooks. Only the
  // selected one is ever started, so the other stays inert.
  // Logged-in user id — scopes the autosave draft so one person's in-progress
  // form never surfaces to another (or after a fresh login).
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
  }, []);

  // Which store this run belongs to — scopes dedupe/quota server-side and,
  // once a store is selected, the autosave draft too (a store's in-progress
  // form shouldn't bleed into another store's).
  const { currentStore, stores: userStores, loading: storesLoading, refresh: refreshStores } = useStore();

  const streamHook = useGenerationStream();
  const jobHook = useGenerationJob(userId, currentStore?.id ?? null);
  const useJobs = process.env.NEXT_PUBLIC_GENERATION_MODE !== "stream";
  const { state, start, cancel, reset } = useJobs ? jobHook : streamHook;

  // A recovered queued/running job starts in the same workflow as a new run.
  useEffect(() => {
    if (useJobs && jobHook.jobId && jobHook.state.running) {
      setWorkflow((stage) => nextWorkflowStage(stage, "start"));
    }
  }, [useJobs, jobHook.jobId, jobHook.state.running]);

  useEffect(() => {
    setWorkflow("idle");
    setTitleEdits({});
    recordedRef.current = false;
    setSyncError("");
  }, [userId, currentStore?.id]);

  // How much of this month's quota is left — shown right in the composer so
  // a seller can see the cost of a run before generating, without having to
  // find the sidebar (which is off-canvas by default on mobile).
  const [quotaRemaining, setQuotaRemaining] = useState<number | null>(null);

  // Has this account ever completed a run? Drives the first-run guide.
  // null while unknown — the guide treats that as "already generated" so
  // it can't flash onto the screen of a long-time customer mid-load.
  const [hasGenerated, setHasGenerated] = useState<boolean | null>(null);
  useEffect(() => {
    if (!userId) return;
    supabaseBrowser
      .from("generation_runs")
      .select("id", { count: "exact", head: true })
      .then(({ count }) => setHasGenerated((count ?? 0) > 0));
  }, [userId]);
  useEffect(() => {
    if (!userId) return;
    supabaseBrowser
      .from("users")
      .select("plan, listings_used_this_month")
      .eq("id", userId)
      .single()
      .then(({ data }) => {
        if (!data) return;
        const plan: PlanId = data.plan && data.plan in PLAN_LIMITS ? data.plan : "none";
        setQuotaRemaining(Math.max(0, PLAN_LIMITS[plan] - (data.listings_used_this_month ?? 0)));
      });
    // Re-check after a run completes so the number reflects what was just used.
  }, [userId, state.result]);

  // ── Autosave: form drafts survive a crashed tab / accidental refresh ──
  const snapshot: FormSnapshot = {
    mode, seller, keyword, minPrice, maxPrice, condition, quantity, maxItems, location, postal, siteId,
    dispatch, returnsAccepted, returnWithin, returnPaidBy, shippingService, pricing,
    descTheme, descAccent, descBg,
  };
  // Per-store key (falls back to per-user, then anon, while stores are still
  // loading) + an "is this an untouched form?" test, so a saved draft only
  // ever belongs to the store it was written for and empty forms are never
  // saved. v2: pricing rate fields are now stored as percents, not decimals —
  // a fresh key stops an old-scale draft (0.15) restoring as "0.15%".
  const draftKey = `lj_tool_draft_${currentStore?.id ?? userId ?? "anon"}_v2`;
  const { restored, restoredAt, clear: clearAutosave, dismissRestored } = useAutosave<FormSnapshot>(
    draftKey,
    snapshot,
    800,
    { isEmpty: isEmptySnapshot }
  );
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
    // Guard each with a presence check so drafts saved before these fields
    // existed still restore cleanly (keeping the current defaults).
    if (restored.dispatch !== undefined) setDispatch(restored.dispatch);
    if (restored.returnsAccepted !== undefined) setReturnsAccepted(restored.returnsAccepted);
    if (restored.shippingService !== undefined) setShippingService(restored.shippingService);
    if (restored.returnWithin !== undefined) setReturnWithin(restored.returnWithin);
    if (restored.returnPaidBy !== undefined) setReturnPaidBy(restored.returnPaidBy);
    // Merge over the defaults so drafts saved before new pricing fields
    // existed (strategy, multiplier) still restore cleanly.
    setPricing({ ...DEFAULT_PRICING, ...restored.pricing });
    if (restored.descTheme) setDescTheme(restored.descTheme);
    if (restored.descAccent !== undefined) setDescAccent(restored.descAccent);
    if (restored.descBg !== undefined) setDescBg(restored.descBg);
    dismissRestored();
    setRestoreBannerDismissed(true);
    showToast("Restored your previous draft.", "info");
  }

  /*
   * Per-store defaults.
   *
   * Applied on store change, and only to fields the store actually has a
   * saved value for — so a store configured before a field existed keeps
   * the app default for it rather than getting an empty string.
   *
   * Ordering against the localStorage draft matters: this runs on store
   * switch, while applyRestored() only runs when the customer clicks
   * "restore". A draft is a half-finished run and should win over a
   * default when the customer explicitly asks for it, which is exactly
   * what that ordering gives us.
   */
  const appliedDefaultsFor = useRef<string | null>(null);
  useEffect(() => {
    const storeId = currentStore?.id;
    if (!storeId || appliedDefaultsFor.current === storeId) return;
    appliedDefaultsFor.current = storeId;

    const d = currentStore?.generation_defaults as Partial<FormSnapshot> | null | undefined;
    if (!d) return;

    if (d.mode === "search" || d.mode === "items") setMode(d.mode);
    if (typeof d.seller === "string") setSeller(d.seller);
    if (typeof d.keyword === "string") setKeyword(d.keyword);
    if (typeof d.minPrice === "string") setMinPrice(d.minPrice);
    if (typeof d.maxPrice === "string") setMaxPrice(d.maxPrice);
    if (typeof d.condition === "string") setCondition(d.condition);
    if (typeof d.quantity === "string") setQuantity(d.quantity);
    if (typeof d.maxItems === "string") setMaxItems(d.maxItems);
    if (typeof d.location === "string") setLocation(d.location);
    if (typeof d.postal === "string") setPostal(d.postal);
    if (typeof d.dispatch === "string") setDispatch(d.dispatch);
    if (typeof d.returnsAccepted === "boolean") setReturnsAccepted(d.returnsAccepted);
    if (typeof d.returnWithin === "string") setReturnWithin(d.returnWithin);
    if (d.returnPaidBy === "Seller" || d.returnPaidBy === "Buyer") setReturnPaidBy(d.returnPaidBy);
    if (typeof d.shippingService === "string") setShippingService(d.shippingService);
    if (d.pricing) setPricing((p) => ({ ...p, ...d.pricing }));
    if (d.descTheme) setDescTheme(d.descTheme);
    if (typeof d.descAccent === "string") setDescAccent(d.descAccent);
    if (typeof d.descBg === "string") setDescBg(d.descBg);
    // siteId is deliberately NOT restored from defaults — it's derived
    // from the store's marketplace, and letting a stale saved value
    // override it would put US listings on the UK site.
  }, [currentStore]);

  const [savingDefaults, setSavingDefaults] = useState(false);

  /** Persist the form as this store's starting point for future runs. */
  async function saveStoreDefaults() {
    if (!currentStore) {
      showToast("Select a store first.", "error");
      return;
    }
    setSavingDefaults(true);
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const res = await fetch("/api/stores", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${s.session?.access_token ?? ""}`,
        },
        body: JSON.stringify({ store_id: currentStore.id, generation_defaults: snapshot }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Couldn't save your defaults.");
      await refreshStores();
      showToast(`Saved as defaults for ${currentStore.name}.`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Couldn't save your defaults.", "error");
    } finally {
      setSavingDefaults(false);
    }
  }

  useEffect(() => {
    if (pricingMode === "manual" && mode !== "items") {
      setPricingMode("automatic");
    }
  }, [mode, pricingMode]);

  const readyItems = queue.filter((q) => q.status === "ok" && (!q.alreadyListed || keptDuplicates.has(q.id)));
  const pendingDuplicates = queue.filter((q) => q.status === "ok" && q.alreadyListed && !keptDuplicates.has(q.id));
  const checkingCount = queue.filter((q) => q.status === "checking").length;

  function setP(k: Exclude<keyof typeof DEFAULT_PRICING, "strategy">, v: string) {
    setPricing((p) => ({ ...p, [k]: v }));
  }

  function setStrategy(s: "multiplier" | "formula" | "auto") {
    setPricing((p) => ({ ...p, strategy: s }));
  }

  // A percent-stored rate field as a decimal (13.6 → 0.136).
  function rate(field: (typeof PERCENT_FIELDS)[number]): number {
    return (parseFloat(pricing[field]) || 0) / 100;
  }

  function previewPrice(src: number): string {
    if (pricing.strategy === "multiplier") {
      const m = parseFloat(pricing.multiplier);
      if (Number.isNaN(m) || m <= 0) return "—";
      return (Math.ceil(src * m * 100) / 100).toFixed(2);
    }
    // "formula" and "auto" both solve the listing price the same way —
    // "auto" additionally reports real profit after the sale settles.
    const b = parseFloat(pricing.source_buffer) || 1;
    const o = parseFloat(pricing.price_offset) || 0;
    const div = 1 - rate("ad_rate") - rate("marketplace_fee") - rate("other_deduction") - rate("target_profit");
    if (div <= 0) return "—";
    return ((src * b + o) / div).toFixed(2);
  }

  // The eBay category's fee minus any store-subscription discount — the
  // effective rate the fee calculator applies (see lib/ebayFees.ts).
  const calcCategoryList = categoriesFor(currentStore?.country);
  const calcCategory = calcCategoryList.find((c) => c.id === calc.category) ?? calcCategoryList[0];
  const calcBaseFvf = calc.category === "custom" ? parseFloat(calc.customFvf) || 0 : calcCategory.fvfPct;
  const calcStoreDiscount = STORE_TIERS.find((t) => t.id === calc.storeTier)?.fvfDiscountPct ?? 0;
  const calcEffFvf = effectiveFvfPct(calcBaseFvf, calcStoreDiscount);
  const calcResult = computeEbayFees({
    price: parseFloat(calc.price) || 0,
    shipCharged: parseFloat(calc.shipCharged) || 0,
    itemCost: parseFloat(calc.itemCost) || 0,
    shipCost: parseFloat(calc.shipCost) || 0,
    fvfPct: calcEffFvf,
    adRatePct: parseFloat(calc.adRatePct) || 0,
    international: calc.international,
  });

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

  // Look up one item and update its queue entry with what we found.
  async function previewOne(id: string, token: string) {
    try {
      const res = await fetch("/api/preview-item", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ item_id: id, store_id: currentStore?.id }),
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
            priorListing: data.prior_listing ?? null,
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

  function clearQueue() {
    setQueue([]);
    setItemInput("");
    setManualPrices({});
    setLockedItems(new Set());
    setKeptDuplicates(new Set());
  }

  function keepDuplicate(id: string) {
    setKeptDuplicates((s) => new Set(s).add(id));
    showToast("Kept — it'll be included in this run.", "info");
  }

  function toggleLock(id: string) {
    let willLock = false;
    setLockedItems((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else { next.add(id); willLock = true; }
      return next;
    });
    showToast(willLock ? "Price locked — excluded from bulk adjustments." : "Price unlocked.", "info");
  }

  async function generate(extraAllowDuplicates?: string[]) {
    setError("");
    setFocusedRow(null);
    setTitleEdits({});
    recordedRef.current = false;
    setWorkflow((stage) => nextWorkflowStage(stage, "reset"));
    setSyncError("");

    const itemIds = readyItems.map((q) => q.id);
    const problems: string[] = [];
    if (!currentStore) {
      problems.push(
        storesLoading ? "Still loading your stores — try again in a moment." : "Select a store first."
      );
    }
    if (mode === "search") {
      if (!seller.trim()) problems.push("Supplier eBay username is required.");
      if (!keyword.trim()) problems.push("Keyword is required.");
    } else {
      if (itemIds.length === 0) problems.push("Add at least one valid item number first.");
    }
    if (currentStore && currentStore.country !== "US") {
      if (!location.trim()) problems.push("Location is required.");
      if (!/^[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}$/i.test(postal.trim()))
        problems.push("Enter a valid UK postcode — e.g. SW1A 1AA");
    } else {
      if (!/^[^,]+,\s*[A-Za-z]{2}$/.test(location.trim()))
        problems.push('Location must be "City,ST" — e.g. Miami,FL');
      if (!/^\d{5}$/.test(postal.trim()))
        problems.push("ZIP must be 5 digits.");
    }
    if (problems.length) {
      setError(problems.join(" "));
      // Jump to the tab holding the first unresolved field so the user can
      // see what to fix instead of hunting for it across tabs.
      if (mode === "search" && (!seller.trim() || !keyword.trim())) setActiveTab("source");
      else if (mode === "items" && itemIds.length === 0) setActiveTab("source");
      else setActiveTab("fulfilment");
      return;
    }

    const token = await getToken();
    if (!token) return;

    const bulkAdjustPct = parseFloat(bulk.bulkAdjustPct);
    const priceFloor = parseFloat(bulk.priceFloor);
    const priceCeiling = parseFloat(bulk.priceCeiling);

    const payload: Record<string, unknown> = {
      store_id: currentStore?.id,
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
      dispatch: parseInt(dispatch) || 3,
      returns: {
        accepted: returnsAccepted,
        within: returnWithin,
        paid_by: returnPaidBy,
      },
      ...(shippingService.trim() ? { shipping: { service: shippingService.trim() } } : {}),
      // For non-US stores the Motors/general toggle doesn't apply — the
      // store's own site_id (e.g. "UK") always wins over the dropdown.
      site_id: currentStore && currentStore.country !== "US" ? currentStore.site_id : siteId,
      marketplace: currentStore?.marketplace,
      country: currentStore?.country,
      currency: currentStore?.currency,
      pricing: {
        strategy: pricing.strategy,
        // Percent-stored rate fields go back to decimals for the backend
        // (13.6 → 0.136); everything else is sent as typed.
        ...Object.fromEntries(
          Object.entries(pricing)
            .filter(([k]) => k !== "strategy")
            .map(([k, v]) => {
              const n = parseFloat(v as string) || 0;
              return [k, (PERCENT_FIELDS as readonly string[]).includes(k) ? n / 100 : n];
            })
        ),
      },
      pricing_mode: pricingMode,
      round_99: bulk.round99,
    };
    const allowDups = [
      ...(mode === "items" ? readyItems.filter((q) => q.alreadyListed).map((q) => q.id) : []),
      ...(extraAllowDuplicates ?? []),
    ];
    if (allowDups.length > 0) payload.allow_duplicates = allowDups;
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

    payload.description_theme = descTheme;
    const hex = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
    const descColors: Record<string, string> = {};
    if (hex.test(descAccent)) descColors.accent = descAccent;
    if (hex.test(descBg)) descColors.background = descBg;
    if (Object.keys(descColors).length > 0) payload.description_colors = descColors;

    track("generation_started", {
      mode,
      items: typeof payload.max_items === "number" ? payload.max_items : (payload.item_ids as unknown[] | undefined)?.length ?? 0,
      marketplace: currentStore?.marketplace ?? "unknown",
    });
    setWorkflow((stage) => nextWorkflowStage(stage, "start"));
    await start(payload, token);
  }

  // React to terminal states from the stream (success/empty/error) to fire
  // toasts + notification history, and clear the queue on success.
  useEffect(() => {
    if (state.result?.status === "success") {
      setWorkflow((stage) => nextWorkflowStage(stage, "preview_ready"));
      const v = state.result.validation;
      track("generation_completed", { rows: state.result.rows ?? 0, score: v?.score ?? 0 });
      showToast(`${state.result.rows} listing${state.result.rows === 1 ? "" : "s"} generated`);
      pushNotification(
        "export",
        `Preview ready: ${state.result.rows} listing${state.result.rows === 1 ? "" : "s"} generated`,
        `${state.result.keyword} · ${state.result.supplier}`
      );
      if (v && v.critical_count + v.warning_count > 0) {
        pushNotification(
          "validation",
          `${v.critical_count} critical, ${v.warning_count} warning issue(s) found`,
          `Upload readiness score: ${v.score}/100`
        );
      }
      if (mode === "items") {
        clearQueue();
      }
      clearAutosave();
    } else if (state.result?.status === "empty") {
      showToast(state.result.message || "No new items.", "info");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.result]);

  useEffect(() => {
    if (state.error) {
      // 403 from the generate path is always the quota gate (auth failures
      // are 401), so it's the one failure worth counting separately — it's
      // the signal that someone is ready to upgrade.
      if (state.error.statusCode === 403) track("limit_hit");
      track("generation_failed", { status: state.error.statusCode });
      pushNotification("error", "Generation failed", state.error.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.error]);

  async function recordRun(result: NonNullable<typeof state.result>) {
    if (result.status !== "success") return;
    if (recordedRef.current) return;
    recordedRef.current = true;
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const userId = s.session?.user.id;
      if (!userId) return;
      if (!currentStore?.id) {
        // Every run should belong to a store (store_id is NOT NULL on both
        // tables below) — /tool already requires a selected store to
        // generate, so this is a defensive guard, not the expected path.
        showToast("No store selected — this run wasn't saved to your history.", "error");
        return;
      }
      const storeId = currentStore.id;
      const { data: run } = await supabaseBrowser
        .from("generation_runs")
        .insert({
          store_id: storeId,
          user_id: userId,
          keyword: result.keyword ?? null,
          supplier: result.supplier ?? null,
          rows: result.rows ?? 0,
          warning_count: result.validation?.warning_count ?? 0,
          critical_count: result.validation?.critical_count ?? 0,
          csv_size_bytes: result.ebay_csv?.size_bytes ?? null,
          total_value: result.total_value ?? null,
        })
        .select("id")
        .single();
      // Persist the listing rows too, so /listings/[id] can show what was
      // actually in this run later — the CSV itself is still download-only
      // (not re-fetchable), but this lightweight index survives.
      if (run?.id && result.listings && result.listings.length > 0) {
        const { data: insertedItems } = await supabaseBrowser
          .from("generation_run_items")
          .insert(
            result.listings.map((l) => ({
              run_id: run.id,
              store_id: storeId,
              user_id: userId,
              row_index: l.row,
              item_id: l.item_id,
              sku: l.sku,
              title: titleEdits[l.sku] ?? l.title,
              price: l.price,
              source_price: l.source_price,
              category: l.category,
              category_name: l.category_name ?? null,
              image: l.image,
            }))
          )
          .select("id, row_index");

        // Seed the live, editable inventory from this run too —
        // inventory_items is separate from generation_run_items (which
        // stays a write-once historical snapshot) so status/price/etc.
        // can be edited later without touching that immutable record.
        if (insertedItems && insertedItems.length > 0) {
          const runItemIdByRow = new Map(insertedItems.map((r) => [r.row_index, r.id]));
          await supabaseBrowser.from("inventory_items").insert(
            result.listings.map((l) => ({
              store_id: storeId,
              user_id: userId,
              source: "listjet",
              run_item_id: runItemIdByRow.get(l.row) ?? null,
              sku: l.sku,
              title: titleEdits[l.sku] ?? l.title,
              price: l.price,
              quantity: useJobs ? (jobHook.requestContext?.quantity ?? (parseInt(quantity) || 1)) : (parseInt(quantity) || 1),
              category: l.category,
              category_name: l.category_name ?? null,
              image: l.image,
              status: "active",
              // Powers the "Check supplier" stock/price watch on /inventory.
              source_item_id: l.item_id ?? null,
              source_price: l.source_price ?? null,
            }))
          );
        }
      }
      // Upload the CSV bytes to Storage so the Exports / run-detail pages can
      // offer a real re-download later — /generate only ever returns the
      // content once, in-memory, so this is the only durable copy. Title
      // edits are applied here the same way the user's own download applies
      // them, so a later re-download from Exports matches what was actually
      // downloaded tonight, not a stale pre-edit version.
      if (run?.id) {
        const csvPathUpdates: Record<string, string> = {};
        if (result.ebay_csv?.content) {
          const content = applyColumnEdits(result.ebay_csv.content, "CustomLabel", "Title", titleEdits);
          const path = `${userId}/${run.id}/ebay.csv`;
          const { error } = await supabaseBrowser.storage
            .from("run-exports")
            .upload(path, new Blob([content], { type: "text/csv" }));
          if (!error) csvPathUpdates.ebay_csv_path = path;
        }
        if (result.tracking_csv?.content) {
          const content = applyColumnEdits(result.tracking_csv.content, "SKU", "ITEM TITLE", titleEdits);
          const path = `${userId}/${run.id}/tracking.csv`;
          const { error } = await supabaseBrowser.storage
            .from("run-exports")
            .upload(path, new Blob([content], { type: "text/csv" }));
          if (!error) csvPathUpdates.tracking_csv_path = path;
        }
        if (Object.keys(csvPathUpdates).length > 0) {
          await supabaseBrowser
            .from("generation_runs")
            .update(csvPathUpdates)
            .eq("id", run.id);
        }
      }
    } catch {
      // Best-effort — history is a convenience, not load-bearing for the
      // export itself, so a failed write here shouldn't interrupt the user.
    }
  }

  function download(file?: CsvFile, titleColumn?: "Title" | "ITEM TITLE", skuColumn?: "CustomLabel" | "SKU") {
    if (useJobs && jobHook.jobStoreId !== currentStore?.id) {
      showToast("Select the store for this run before downloading.", "error");
      return;
    }
    const eligibility = getExportEligibility(state.result?.validation, titleEdits);
    if (!eligibility.canExport) { showToast(eligibility.reason, "error"); return; }
    if (!file?.content || !file.filename) return;
    const content =
      titleColumn && skuColumn
        ? applyColumnEdits(file.content, skuColumn, titleColumn, titleEdits)
        : file.content;
    const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = file.filename;
    a.click();
    setWorkflow((stage) => nextWorkflowStage(stage, "download"));
    showToast(`Download started (${file.filename})`);
    URL.revokeObjectURL(url);
  }

  // Counts only titles that actually DIFFER from what was generated —
  // typing and then undoing leaves a key in titleEdits, so a plain
  // Object.keys() length would over-report.
  const editedTitleCount = (state.result?.listings ?? []).filter(
    (l) => titleEdits[l.sku] !== undefined && titleEdits[l.sku] !== l.title
  ).length;

  // The explicit commit step. Generation produces a *preview*; this is what
  // turns it into an export — saving the run to history/Inventory and
  // uploading the CSV (with whatever titles are on screen right now) to
  // Storage, then revealing the download buttons. Downloads themselves stay
  // live against titleEdits, so a title changed after this still lands in
  // the next downloaded file.
  async function syncExport() {
    if (!useJobs || !jobHook.jobId) { setSyncError("Duplicate tracking could not be updated for this run. Use the job-based generation mode for tracking."); return; }
    try {
      const { data } = await supabaseBrowser.auth.getSession();
      if (!data.session?.access_token) throw new Error("Please sign in to retry duplicate tracking.");
      const response = await fetch(`/api/jobs/${jobHook.jobId}/export`, { method: "POST", headers: { Authorization: `Bearer ${data.session.access_token}` } });
      if (!response.ok) throw new Error("Duplicate tracking could not be updated. You can still download your CSV.");
      setSyncError("");
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : "Duplicate tracking could not be updated.");
    }
  }

  function generateCsv() {
    if (state.result?.status !== "success") return;
    if (useJobs && jobHook.jobStoreId !== currentStore?.id) {
      showToast("Select the store for this run before preparing the CSV.", "error");
      return;
    }
    const eligibility = getExportEligibility(state.result.validation, titleEdits);
    if (!eligibility.canExport) {
      showToast(eligibility.reason, "error");
      document.getElementById("validation-report")?.focus();
      return;
    }
    recordRun(state.result);
    if (useJobs) jobHook.forgetRecovery();
    track("csv_prepared", { rows: state.result.rows ?? 0, edited_titles: editedTitleCount });
    setWorkflow((stage) => nextWorkflowStage(stage, "prepare"));
    void syncExport();
    showToast(
      editedTitleCount > 0
        ? `CSV built with ${editedTitleCount} edited title${editedTitleCount === 1 ? "" : "s"}`
        : "CSV built — ready to download"
    );
  }

  const showRestoreBanner = !!restored && !restoreBannerDismissed && !state.running && !state.result;

  const priceSummary = mode === "items" && readyItems.length > 0
    ? readyItems.reduce((sum, q) => {
        const base = pricingMode === "manual"
          ? parseFloat(manualPrices[q.id] ?? previewPrice(parseFloat(q.price || "0"))) || 0
          : parseFloat(previewPrice(parseFloat(q.price || "0"))) || 0;
        return sum + applyBulkPreview(base, bulk, lockedItems.has(q.id));
      }, 0)
    : null;

  const sourceReady = mode === "search"
    ? seller.trim().length > 0 && keyword.trim().length > 0
    : readyItems.length > 0 && checkingCount === 0;
  const detailsReady = location.trim().length > 0 && postal.trim().length > 0;
  const canGenerate = !state.running && sourceReady && detailsReady;
  // How many batch-wide price rules are set — shown as a badge on the
  // Bulk adjustments sub-tab so an active rule is never hidden behind a tab.
  const bulkActiveCount =
    (bulk.bulkAdjustPct ? 1 : 0) + (bulk.round99 ? 1 : 0) + (bulk.priceFloor ? 1 : 0) + (bulk.priceCeiling ? 1 : 0);
  const generateDisabled =
    state.running ||
    (mode === "items" && (readyItems.length === 0 || checkingCount > 0));

  // The run phase owns the page once a generation starts; the composer
  // returns when the user explicitly starts a new run.
  const inRunPhase = state.running || !!state.result || !!state.error || !!state.startedAt;

  // ⌘↵ / Ctrl+↵ generates from anywhere in the composer.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !inRunPhase && !generateDisabled) {
        e.preventDefault();
        generate();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRunPhase, generateDisabled, mode, seller, keyword, minPrice, maxPrice, condition, quantity, maxItems, location, postal, siteId, dispatch, returnsAccepted, returnWithin, returnPaidBy, shippingService, pricing, pricingMode, bulk, queue, manualPrices, lockedItems]);

  const runContextTitle = mode === "search"
    ? (keyword.trim() ? `“${keyword.trim()}”` : "Seller search")
    : "Hand-picked items";
  const runContextSub = mode === "search"
    ? (seller.trim() ? `from ${seller.trim()}` : "")
    : `${state.result?.rows ?? readyItems.length} item${(state.result?.rows ?? readyItems.length) === 1 ? "" : "s"}`;

  const footHint = error
    ? error
    : mode === "search"
    ? !sourceReady
      ? "Add a supplier username and a keyword to get started."
      : !detailsReady
      ? "Add your item location so the batch passes eBay's requirements."
      : `Search ${seller.trim()} for “${keyword.trim()}” · up to ${parseInt(maxItems) || 25} items`
    : checkingCount > 0
    ? `Checking ${checkingCount} item${checkingCount === 1 ? "" : "s"}…`
    : pendingDuplicates.length > 0
    ? `${pendingDuplicates.length} repeat item${pendingDuplicates.length === 1 ? "" : "s"} waiting for a Keep or Skip decision.`
    : readyItems.length === 0
    ? "Paste eBay item numbers or listing URLs — each one is verified as you add it."
    : !detailsReady
    ? "Add your item location so the batch passes eBay's requirements."
    : `${readyItems.length} item${readyItems.length === 1 ? "" : "s"} ready${priceSummary !== null ? ` · est. total ${formatStoreCurrency(priceSummary, currentStore?.currency ?? "USD")}` : ""}`;

  return (
    <AppShell
      title="Generate"
      actions={
        inRunPhase && !state.running ? (
          <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => { setError(""); reset(); }}>
            New run
          </button>
        ) : undefined
      }
    >
      {inRunPhase ? (
        <div className="lj-composer">
          {useJobs && !jobHook.recoveryAvailable && state.running && (
            <div className="lj-banner lj-banner-warn" role="status">
              This browser could not save the recovery link. Keep this page open to follow your run.
            </div>
          )}
          {/* ── Run context: what this run is, always visible ── */}
          <div className="lj-run-context">
            {state.running && <span className="lj-pulse-dot sm" aria-hidden />}
            <div style={{ minWidth: 0 }}>
              <span className="lj-run-context-title">{runContextTitle}</span>{" "}
              <span className="lj-run-context-sub">{runContextSub}</span>
            </div>
            <span className="lj-toolbar-spacer" />
            {state.running ? (
              <button className="lj-btn lj-btn-ghost lj-btn-sm" onClick={cancel}>Cancel run</button>
            ) : (
              <button className="lj-btn lj-btn-ghost lj-btn-sm" onClick={() => { setError(""); reset(); }}>
                Edit &amp; run again
              </button>
            )}
          </div>

          {(state.running || (state.startedAt && !state.result && !state.error)) && (
            <ProcessingPipeline state={state} />
          )}

          {state.error && <SmartError info={state.error} onRetry={() => generate()} onCheckStatus={useJobs && state.error.job_id ? async () => {
            const { data } = await supabaseBrowser.auth.getSession();
            if (data.session?.access_token && state.error?.job_id) { setWorkflow((stage) => nextWorkflowStage(stage, "start")); jobHook.attach(state.error.job_id, data.session.access_token); }
            else showToast("Please sign in to check the job status.", "error");
          } : undefined} />}

          {state.result?.status === "empty" && (
            <div className="lj-banner lj-banner-info">
              <span className="lj-banner-dot" />
              <div className="lj-banner-body">{state.result.message}</div>
              <div className="lj-banner-actions">
                <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => { setError(""); reset(); }}>
                  Back to setup
                </button>
              </div>
            </div>
          )}

          {/* Repeats the dedupe registry skipped — let the user decide to keep them */}
          {!state.running && (state.result?.duplicates?.length ?? 0) > 0 && (
            <div className="lj-banner lj-banner-info" style={{ flexWrap: "wrap" }}>
              <span className="lj-banner-dot" />
              <div className="lj-banner-body">
                {state.result!.duplicates!.length} item
                {state.result!.duplicates!.length === 1 ? " was" : "s were"} skipped because
                they were previously processed.
                Want to keep {state.result!.duplicates!.length === 1 ? "it" : "them"} this time?
                <Tooltip label="Duplicate detection">
                  ListJet automatically checks every item against your own listing
                  history on your account. A prior match does not necessarily mean an item was uploaded.
                </Tooltip>
                {/* Describe the recorded state for each repeat. */}
                <ul className="lj-dup-list">
                  {state.result!.duplicates!.slice(0, 50).map((d) => (
                    <li key={d.item_id} className="lj-dup-row">
                      <span className="lj-dup-title">{d.title || `Item ${d.item_id}`}</span>
                      <span className="lj-dup-meta">{formatPriorListing(d)}</span>
                    </li>
                  ))}
                  {state.result!.duplicates!.length > 50 && (
                    <li className="lj-dup-row lj-caption">
                      …and {state.result!.duplicates!.length - 50} more
                    </li>
                  )}
                </ul>
              </div>
              <div className="lj-banner-actions">
                <button
                  className="lj-btn lj-btn-outline lj-btn-sm"
                  onClick={() => generate(state.result!.duplicates!.map((d) => d.item_id))}
                >
                  Keep &amp; run again
                </button>
              </div>
            </div>
          )}

          {state.result?.status === "success" && (
            <>
              {state.result.exportTrackingMode === "ephemeral_stream" && <div className="lj-banner lj-banner-warn">This preview uses streaming mode. Export tracking cannot be verified for this run; use job mode for verified tracking.</div>}
              {syncError && <div className="lj-banner lj-banner-warn" role="alert">{syncError} {useJobs && <button className="lj-btn lj-btn-outline" onClick={() => void syncExport()}>Retry tracking sync</button>}</div>}
              <SuccessScreen
                result={state.result}
                state={state}
                exported={exported}
                editedCount={editedTitleCount}
                titleEdits={titleEdits}
                onGenerateCsv={generateCsv}
                onDownloadEbay={() => download(state.result?.ebay_csv, "Title", "CustomLabel")}
                onDownloadTracking={() => download(state.result?.tracking_csv, "ITEM TITLE", "SKU")}
              />
              <div id="validation-report" tabIndex={-1}>
                {state.result.validation ? <ValidationPanel validation={state.result.validation} onNavigateToRow={setFocusedRow} /> : (
                  <div className="lj-banner lj-banner-warn" role="alert">Validation not checked. Run the preview again before exporting. <button onClick={() => generate()}>Run preview again</button></div>
                )}
              </div>
              {state.result.listings && (
                <ListingsTable
                  listings={state.result.listings}
                  focusedRow={focusedRow}
                  location={useJobs ? (jobHook.requestContext?.location ?? location.trim()) : location.trim()}
                  quantity={useJobs ? (jobHook.requestContext?.quantity ?? (parseInt(quantity) || 1)) : (parseInt(quantity) || 1)}
                  titleEdits={titleEdits}
                  onTitleEdit={(sku, title) => setTitleEdits((prev) => ({ ...prev, [sku]: title }))}
                />
              )}
            </>
          )}
        </div>
      ) : (
        <div className="lj-composer">
          <FirstRunGuide
            userId={userId}
            hasStore={!!currentStore}
            hasGenerated={hasGenerated !== false}
          />
          {showRestoreBanner && (
            <div className="lj-banner lj-banner-info">
              <span className="lj-banner-dot" />
              <div className="lj-banner-body">
                We found a saved draft from {restoredAt ? new Date(restoredAt).toLocaleString() : "earlier"} — restore it?
              </div>
              <div className="lj-banner-actions">
                <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={applyRestored}>Restore</button>
                <button className="lj-btn lj-btn-ghost lj-btn-sm" onClick={() => { clearAutosave(); setRestoreBannerDismissed(true); }}>
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {!storesLoading && userStores.length === 0 && (
            <div className="lj-banner lj-banner-info">
              <span className="lj-banner-dot" />
              <div className="lj-banner-body">
                You don&apos;t have a store yet — create one to start generating listings.
              </div>
              <div className="lj-banner-actions">
                <a href="/stores" className="lj-btn lj-btn-outline lj-btn-sm">Create a store</a>
              </div>
            </div>
          )}

          {currentStore && (
            <div
              className="lj-caption"
              style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)", marginBottom: "var(--lj-s2)" }}
            >
              Generating for
              <strong style={{ color: "var(--lj-ink)" }}>{currentStore.name}</strong>
              <span className="lj-badge lj-badge-neutral plain">
                {currentStore.marketplace === "EBAY_GB" ? "eBay UK" : currentStore.marketplace === "EBAY_US" ? "eBay US" : currentStore.marketplace}
              </span>
              <span className="lj-toolbar-spacer" />
              <a href="/stores" className="lj-link-quiet">Switch store</a>
            </div>
          )}

          <div className="lj-card lj-composer-card">
            {/* ── Tab rail: the whole setup split into blocks so no single
                 screen is overwhelming. Each tab shows a check once its
                 required fields are satisfied. ── */}
            <div className="lj-tabs" role="tablist" aria-label="Listing setup">
              {([
                { id: "source", label: "Source", n: 1, done: sourceReady },
                { id: "fulfilment", label: "Shipping & returns", n: 2, done: detailsReady },
                { id: "pricing", label: "Pricing", n: 3, done: null },
                { id: "design", label: "Description", n: 4, done: null },
              ] as const).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  id={`setup-tab-${t.id}`}
                  aria-controls={`setup-panel-${t.id}`}
                  tabIndex={activeTab === t.id ? 0 : -1}
                  onKeyDown={(event) => {
                    const ids = ["source", "fulfilment", "pricing", "design"] as const;
                    const index = ids.indexOf(t.id);
                    const next = nextTabIndex(event.key, index, ids.length);
                    if (next === null) return;
                    event.preventDefault();
                    setActiveTab(ids[next]);
                    document.getElementById(`setup-tab-${ids[next]}`)?.focus();
                  }}
                  aria-selected={activeTab === t.id}
                  className={`lj-tab ${activeTab === t.id ? "active" : ""} ${t.done ? "done" : ""}`}
                  onClick={() => setActiveTab(t.id)}
                >
                  <span className="lj-tab-no">{t.done ? <IconCheck /> : t.n}</span>
                  <span className="lj-tab-label">{t.label}</span>
                </button>
              ))}
            </div>

            {/* ── 1 · Source ── */}
            <section className="lj-tab-panel" role="tabpanel" id="setup-panel-source" aria-labelledby="setup-tab-source" tabIndex={0} hidden={activeTab !== "source"}>
              <div className="lj-tab-panel-head">
                <div className="lj-tab-panel-title">
                  <h2>Where do the items come from?</h2>
                  <p>Search a supplier&apos;s store, or paste exact eBay item numbers.</p>
                </div>
                <div className="lj-seg" role="group" aria-label="Item source">
                  <button
                    type="button"

                    aria-pressed={mode === "search"}
                    className={`lj-seg-btn ${mode === "search" ? "active" : ""}`}
                    onClick={() => setMode("search")}
                  >
                    Seller search
                  </button>
                  <button
                    type="button"

                    aria-pressed={mode === "items"}
                    className={`lj-seg-btn ${mode === "items" ? "active" : ""}`}
                    onClick={() => setMode("items")}
                  >
                    Item numbers
                  </button>
                </div>
              </div>

              <div className="lj-composer-fields">
                {mode === "search" ? (
                  <>
                    <div className="lj-form-row">
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-seller">Supplier username</label>
                        <input
                          id="gen-seller" aria-invalid={error.includes("Supplier eBay username") ? "true" : undefined} aria-describedby={error.includes("Supplier eBay username") ? "generation-form-error" : undefined}
                          className="lj-input"
                          value={seller}
                          onChange={(e) => setSeller(e.target.value)}
                          placeholder="e.g. some-wholesale-seller"
                        />
                      </div>
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-keyword">Keyword</label>
                        <input
                          id="gen-keyword" aria-invalid={error.includes("Keyword is required") ? "true" : undefined} aria-describedby={error.includes("Keyword is required") ? "generation-form-error" : undefined}
                          className="lj-input"
                          value={keyword}
                          onChange={(e) => setKeyword(e.target.value)}
                          placeholder="e.g. wireless charger"
                        />
                      </div>
                    </div>
                    <div className="lj-form-row lj-form-row-4">
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-min">Min price</label>
                        <input id="gen-min" className="lj-input lj-mono" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} placeholder="Any" inputMode="decimal" />
                      </div>
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-max">Max price</label>
                        <input id="gen-max" className="lj-input lj-mono" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} placeholder="Any" inputMode="decimal" />
                      </div>
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-cond">Condition</label>
                        <span className="lj-select-wrap">
                          <select id="gen-cond" className="lj-select" value={condition} onChange={(e) => setCondition(e.target.value)}>
                            <option value="ANY">Any</option>
                            <option value="NEW">New</option>
                            <option value="USED">Used</option>
                          </select>
                        </span>
                      </div>
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="gen-maxitems">Max items</label>
                        <input id="gen-maxitems" className="lj-input lj-mono" value={maxItems} onChange={(e) => setMaxItems(e.target.value)} inputMode="numeric" />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <label className="lj-field-label" htmlFor="gen-item-input">
                      Item numbers
                      <Tooltip label="Duplicate detection">
                        Every item you add is checked against your own listing history —
                        if you&apos;ve generated it before, ListJet flags it and lets you
                        choose to keep it anyway or skip it, instead of silently listing
                        a duplicate.
                      </Tooltip>
                    </label>
                    <div className="lj-queue-add">
                      <input
                        id="gen-item-input"
                        className="lj-input"
                        value={itemInput}
                        onChange={(e) => setItemInput(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addItems(); } }}
                        placeholder="Paste item numbers or listing URLs — Enter to add"
                        aria-label="Add eBay item numbers"
                      />
                      <button className="lj-btn lj-btn-outline" onClick={addItems}>Add</button>
                    </div>

                    {queue.length === 0 ? (
                      <p className="lj-caption">
                        Add items from any seller — no search needed. Each one is verified as
                        you add it, and if one was processed before you&apos;ll be asked
                        whether to keep or skip it. You can paste several at once.
                      </p>
                    ) : (
                      <div className="lj-queue">
                        {queue.map((q) => {
                          const kept = keptDuplicates.has(q.id);
                          const included = q.status === "ok" && (!q.alreadyListed || kept);
                          return (
                          <div key={q.id} className={`lj-queue-row ${q.status === "error" || (q.alreadyListed && !kept) ? "muted" : ""}`}>
                            <span className={`lj-queue-state ${q.status === "ok" ? (q.alreadyListed ? "warn" : "ok") : q.status === "error" ? "err" : ""}`}>
                              {q.status === "checking" ? <span className="lj-pulse-dot sm" /> : q.status === "ok" ? (q.alreadyListed && !kept ? "!" : <IconCheck />) : <IconX />}
                            </span>
                            <span className="lj-queue-id">{q.id}</span>
                            <span className="lj-queue-title">
                              {q.status === "checking" && "Checking…"}
                              {q.status === "ok" && (
                                <>
                                  {q.title}
                                  {q.alreadyListed && (
                                    <em className="note-warn">
                                      {" — "}
                                      {q.priorListing ? formatPriorListing(q.priorListing) : "Previously processed (legacy record)"}
                                      {kept ? " (keeping it)" : ". Keep it anyway?"}
                                    </em>
                                  )}
                                </>
                              )}
                              {q.status === "error" && <em className="note-err">{q.error}</em>}
                            </span>
                            {q.status === "ok" && q.alreadyListed && !kept && (
                              <>
                                <button
                                  type="button"
                                  className="lj-btn lj-btn-outline lj-btn-sm"
                                  onClick={() => keepDuplicate(q.id)}
                                >
                                  Keep
                                </button>
                                <button
                                  type="button"
                                  className="lj-btn lj-btn-ghost lj-btn-sm"
                                  onClick={() => removeItem(q.id)}
                                >
                                  Skip
                                </button>
                              </>
                            )}
                            {included && pricingMode === "manual" ? (
                              <input
                                className="lj-input lj-queue-price-input"
                                value={manualPrices[q.id] ?? previewPrice(parseFloat(q.price || "0"))}
                                onChange={(e) => setManualPrices((m) => ({ ...m, [q.id]: e.target.value }))}
                                inputMode="decimal"
                                aria-label={`Manual price for ${q.id}`}
                              />
                            ) : (
                              included && q.price && (
                                <span className="lj-queue-price">{formatStoreCurrency(Number(previewPrice(parseFloat(q.price))), currentStore?.currency ?? "USD")}</span>
                              )
                            )}
                            {included && (
                              <button
                                type="button"
                                className={`lj-queue-act ${lockedItems.has(q.id) ? "locked" : ""}`}
                                aria-label={lockedItems.has(q.id) ? `Unlock price for ${q.id}` : `Lock price for ${q.id}`}
                                title="Exclude from bulk price adjustments"
                                onClick={() => toggleLock(q.id)}
                              >
                                {lockedItems.has(q.id) ? <IconLock /> : <IconUnlock />}
                              </button>
                            )}
                            <button
                              type="button"
                              className="lj-queue-act"
                              aria-label={`Remove ${q.id}`}
                              onClick={() => removeItem(q.id)}
                            >
                              <IconX />
                            </button>
                          </div>
                          );
                        })}
                        <div className="lj-queue-foot">
                          <span>
                            <strong>{readyItems.length}</strong> of {queue.length} ready · max {MAX_SESSION_ITEMS} per run
                          </span>
                          <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={clearQueue}>
                            Clear all
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}

                <div className="lj-form-row">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-site">
                      {currentStore && currentStore.country !== "US" ? "Marketplace" : "Listing category"}
                      {(!currentStore || currentStore.country === "US") && (
                        <Tooltip id="hint-gen-site" label="Listing category">
                          Which eBay category set to build listings for — not which
                          marketplace. eBay Motors uses auto-parts-specific fields like
                          ConditionID and fitment; general eBay covers everything else. To
                          list on a different marketplace (e.g. eBay UK), switch stores —
                          the marketplace is set per store, not here.
                        </Tooltip>
                      )}
                    </label>
                    {currentStore && currentStore.country !== "US" ? (
                      <div className="lj-badge lj-badge-neutral plain" style={{ display: "inline-flex" }}>
                        {currentStore.marketplace === "EBAY_GB" ? "eBay UK" : currentStore.marketplace} · {currentStore.currency}
                      </div>
                    ) : (
                      <span className="lj-select-wrap">
                        <select id="gen-site" aria-describedby="hint-gen-site" className="lj-select" value={siteId} onChange={(e) => setSiteId(e.target.value)}>
                          <option value="US">eBay US (general)</option>
                          <option value="eBayMotors">eBay Motors (auto parts)</option>
                        </select>
                      </span>
                    )}
                  </div>
                  <div />
                </div>
              </div>
            </section>

            {/* ── 2 · Shipping & returns ── */}
            <section className="lj-tab-panel" role="tabpanel" id="setup-panel-fulfilment" aria-labelledby="setup-tab-fulfilment" tabIndex={0} hidden={activeTab !== "fulfilment"}>
              <div className="lj-tab-panel-head">
                <div className="lj-tab-panel-title">
                  <h2>Shipping &amp; returns</h2>
                  <p>Location, handling time and return policy — applied to every listing in the batch.</p>
                </div>
              </div>
              <div className="lj-composer-fields">
                <div className="lj-form-row lj-form-row-3">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-loc">
                      Item location
                      <Tooltip id="hint-gen-loc" label="Item location">
                        eBay requires a location on every listing. This exact
                        {currentStore && currentStore.country !== "US" ? " location" : " city and state"}
                        appears on everything in the batch.
                      </Tooltip>
                    </label>
                    <input
                      id="gen-loc" aria-invalid={error.includes("Location") ? "true" : undefined} aria-describedby={error.includes("Location") ? "hint-gen-loc generation-form-error" : "hint-gen-loc"}
                      className="lj-input"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder={currentStore && currentStore.country !== "US" ? "London" : "Miami,FL"}
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-zip">
                      {currentStore && currentStore.country !== "US" ? "Postcode" : "ZIP"}
                    </label>
                    <input
                      id="gen-zip" aria-invalid={error.includes("postcode") || error.includes("ZIP") ? "true" : undefined} aria-describedby={error.includes("postcode") || error.includes("ZIP") ? "generation-form-error" : undefined}
                      className="lj-input lj-mono"
                      value={postal}
                      onChange={(e) => setPostal(e.target.value)}
                      placeholder={currentStore && currentStore.country !== "US" ? "SW1A 1AA" : "33101"}
                      inputMode={currentStore && currentStore.country !== "US" ? "text" : "numeric"}
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-qty">Quantity per listing</label>
                    <input id="gen-qty" className="lj-input lj-mono" value={quantity} onChange={(e) => setQuantity(e.target.value)} inputMode="numeric" />
                  </div>
                </div>

                <div className="lj-subhead">Dispatch &amp; return policy</div>
                <div className="lj-form-row lj-form-row-3">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-dispatch">
                      Dispatch time
                      <Tooltip id="hint-gen-dispatch" label="Dispatch time">
                        Business days after payment before you dispatch (eBay handling
                        time). Buyers see this as the estimated delivery window, so keep
                        it realistic for your supplier.
                      </Tooltip>
                    </label>
                    <span className="lj-select-wrap">
                      <select id="gen-dispatch" aria-describedby="hint-gen-dispatch" className="lj-select" value={dispatch} onChange={(e) => setDispatch(e.target.value)}>
                        <option value="0">Same business day</option>
                        <option value="1">1 business day</option>
                        <option value="2">2 business days</option>
                        <option value="3">3 business days</option>
                        <option value="5">5 business days</option>
                        <option value="10">10 business days</option>
                      </select>
                    </span>
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-returns">
                      Returns
                      <Tooltip id="hint-gen-returns" label="Returns">
                        Whether buyers can return items. eBay ranks listings that accept
                        returns higher, but you can turn them off for final-sale items.
                      </Tooltip>
                    </label>
                    <span className="lj-select-wrap">
                      <select
                        id="gen-returns" aria-describedby="hint-gen-returns"
                        className="lj-select"
                        value={returnsAccepted ? "yes" : "no"}
                        onChange={(e) => setReturnsAccepted(e.target.value === "yes")}
                      >
                        <option value="yes">Accept returns</option>
                        <option value="no">No returns</option>
                      </select>
                    </span>
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-return-within">Return window</label>
                    <span className="lj-select-wrap">
                      <select
                        id="gen-return-within"
                        className="lj-select"
                        value={returnWithin}
                        onChange={(e) => setReturnWithin(e.target.value)}
                        disabled={!returnsAccepted}
                      >
                        <option value="Days_14">14 days</option>
                        <option value="Days_30">30 days</option>
                        <option value="Days_60">60 days</option>
                      </select>
                    </span>
                  </div>
                </div>
                <div className="lj-form-row lj-form-row-3">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-return-paid">
                      Return shipping paid by
                      <Tooltip id="hint-gen-return-paid" label="Return shipping">
                        Who covers return postage. &quot;Seller&quot; shows as free
                        returns and ranks best; &quot;Buyer&quot; keeps returns
                        available without you paying the postage.
                      </Tooltip>
                    </label>
                    <span className="lj-select-wrap">
                      <select
                        id="gen-return-paid" aria-describedby="hint-gen-return-paid"
                        className="lj-select"
                        value={returnPaidBy}
                        onChange={(e) => setReturnPaidBy(e.target.value as "Seller" | "Buyer")}
                        disabled={!returnsAccepted}
                      >
                        <option value="Seller">Seller (free returns)</option>
                        <option value="Buyer">Buyer</option>
                      </select>
                    </span>
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="gen-shipping-service">
                      Shipping carrier
                      <Tooltip id="hint-gen-shipping-service" label="Shipping carrier">
                        The exact eBay shipping-service code your account uses (not just a
                        carrier name) — check one of your own live listings if unsure. Leave
                        blank to use the default for your marketplace.
                      </Tooltip>
                    </label>
                    <input
                      id="gen-shipping-service" aria-describedby="hint-gen-shipping-service"
                      className="lj-input"
                      value={shippingService}
                      onChange={(e) => setShippingService(e.target.value)}
                      placeholder={currentStore && currentStore.country !== "US" ? "RoyalMail2ndClassStandard" : "USPSPriority"}
                    />
                  </div>
                  <div />
                </div>
                <p className="lj-caption">
                  {returnsAccepted
                    ? `Buyers get ${returnWithin.replace("Days_", "")}-day returns, ${returnPaidBy === "Seller" ? "with you covering return postage (shown as free returns)" : "with the buyer covering return postage"}.`
                    : "Listings are marked as no returns. Note that some categories rank return-friendly listings higher."}
                  {shippingService.trim()
                    ? ` Shipping via ${shippingService.trim()}.`
                    : ` Shipping via your marketplace's default carrier — verify this against a real listing before relying on it.`}
                </p>
              </div>
            </section>

            {/* ── 3 · Pricing ── */}
            <section className="lj-tab-panel" role="tabpanel" id="setup-panel-pricing" aria-labelledby="setup-tab-pricing" tabIndex={0} hidden={activeTab !== "pricing"}>
              <div className="lj-tab-panel-head">
                <div className="lj-tab-panel-title">
                  <h2>Pricing</h2>
                  <p>Pick how each listing price is worked out from the source price.</p>
                </div>
                <PricingControls.ModeSwitch
                  pricingMode={pricingMode}
                  onPricingModeChange={setPricingMode}
                  manualAllowed={mode === "items"}
                />
              </div>
              <div className="lj-composer-fields">
                {/* Live preview stays pinned above the sub-tabs so the effect
                    of any pricing change is always visible. */}
                <div className="lj-formula-preview">
                  <span>
                    A <strong>{formatStoreCurrency(10, currentStore?.currency ?? "USD")}</strong> source item lists at
                  </span>
                  <span className="lj-formula-arrow">→</span>
                  <strong>{formatStoreCurrency(Number(previewPrice(10)), currentStore?.currency ?? "USD")}</strong>
                </div>

                {/* Pricing split into three focused sub-tabs. */}
                <div className="lj-subtabs" role="tablist" aria-label="Pricing settings">
                  {([
                    { id: "strategy", label: "Strategy", badge: 0 },
                    { id: "bulk", label: "Bulk adjustments", badge: bulkActiveCount },
                    { id: "calculator", label: "Fee calculator", badge: 0 },
                  ] as const).map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      role="tab"
                      id={`pricing-tab-${st.id}`}
                      aria-controls={`pricing-panel-${st.id}`}
                      tabIndex={pricingTab === st.id ? 0 : -1}
                      onKeyDown={(event) => {
                        const ids = ["strategy", "bulk", "calculator"] as const;
                        const next = nextTabIndex(event.key, ids.indexOf(st.id), ids.length);
                        if (next === null) return;
                        event.preventDefault(); setPricingTab(ids[next]);
                        document.getElementById(`pricing-tab-${ids[next]}`)?.focus();
                      }}
                      aria-selected={pricingTab === st.id}
                      className={`lj-subtab ${pricingTab === st.id ? "active" : ""}`}
                      onClick={() => setPricingTab(st.id)}
                    >
                      {st.label}
                      {st.badge > 0 && <span className="lj-subtab-badge">{st.badge}</span>}
                    </button>
                  ))}
                </div>

                {pricingTab === "strategy" && (
                <div className="lj-subpanel" role="tabpanel" id="pricing-panel-strategy" aria-labelledby="pricing-tab-strategy" tabIndex={0}>
                <div className="lj-seg lj-seg-block" role="group" aria-label="Pricing strategy">
                  <button
                    type="button"

                    aria-pressed={pricing.strategy === "multiplier"}
                    className={`lj-seg-btn ${pricing.strategy === "multiplier" ? "active" : ""}`}
                    onClick={() => setStrategy("multiplier")}
                  >
                    Markup
                  </button>
                  <button
                    type="button"

                    aria-pressed={pricing.strategy === "formula"}
                    className={`lj-seg-btn ${pricing.strategy === "formula" ? "active" : ""}`}
                    onClick={() => setStrategy("formula")}
                  >
                    Profit
                  </button>
                  <button
                    type="button"

                    aria-pressed={pricing.strategy === "auto"}
                    className={`lj-seg-btn ${pricing.strategy === "auto" ? "active" : ""}`}
                    onClick={() => setStrategy("auto")}
                  >
                    Auto
                  </button>
                </div>

                {pricing.strategy === "multiplier" && (
                  <>
                    <p className="lj-strategy-line">
                      Every item lists at the source price times your markup — simple and predictable.
                    </p>
                    <div className="lj-form-row lj-form-row-3">
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="pricing-multiplier">
                          Markup ×
                          <Tooltip id="hint-pricing-multiplier" label="Markup">
                            Your listing price is the supplier&apos;s price times this
                            number. 2 doubles it (the default), 1.5 adds 50%, 3
                            triples it.
                          </Tooltip>
                        </label>
                        <input id="pricing-multiplier" aria-describedby="hint-pricing-multiplier"
                          className="lj-input lj-mono"
                          value={pricing.multiplier}
                          onChange={(e) => setP("multiplier", e.target.value)}
                          inputMode="decimal"
                          placeholder="2"
                        />
                      </div>
                    </div>
                  </>
                )}

                {pricing.strategy === "formula" && (
                  <>
                    <p className="lj-strategy-line">
                      We solve each price so that, after eBay&apos;s fees, you keep the
                      profit you set below. Just two numbers to start:
                    </p>
                    <div className="lj-form-row">
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="pricing-target_profit">
                          Profit you want to keep
                          <Tooltip id="hint-pricing-target_profit" label="Target profit">
                            The share of the sale price left in your pocket after every
                            fee. 15% means you keep 15¢ of every dollar sold.
                          </Tooltip>
                        </label>
                        <div className="lj-input-suffix">
                          <input id="pricing-target_profit" aria-describedby="hint-pricing-target_profit" className="lj-input lj-mono" value={pricing.target_profit} onChange={(e) => setP("target_profit", e.target.value)} inputMode="decimal" />
                          <span>%</span>
                        </div>
                      </div>
                      <div className="lj-field">
                        <label className="lj-field-label" htmlFor="pricing-marketplace_fee">
                          eBay fee
                          <Tooltip id="hint-pricing-marketplace_fee" label="eBay fee">
                            eBay&apos;s cut of each sale (final value fee). 13.6% is
                            what most categories pay — check yours in Seller Hub.
                          </Tooltip>
                        </label>
                        <div className="lj-input-suffix">
                          <input id="pricing-marketplace_fee" aria-describedby="hint-pricing-marketplace_fee" className="lj-input lj-mono" value={pricing.marketplace_fee} onChange={(e) => setP("marketplace_fee", e.target.value)} inputMode="decimal" />
                          <span>%</span>
                        </div>
                      </div>
                    </div>

                    {/* The rarely-touched fee inputs stay tucked away — sensible
                        defaults mean most sellers never open this. */}
                    <div className="lj-disclosure-block">
                      <button
                        type="button"
                        className="lj-disclosure"
                        aria-expanded={advFeesOpen}
                        onClick={() => setAdvFeesOpen(!advFeesOpen)}
                      >
                        Advanced fees
                        <span className="lj-disclosure-meta">
                          Optional
                          <span className="lj-chev"><IconChevronDown /></span>
                        </span>
                      </button>
                      {advFeesOpen && (
                        <div className="lj-form-row lj-form-row-4" style={{ marginTop: "var(--lj-s3)" }}>
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="pricing-ad_rate">
                              Promoted listings
                              <Tooltip id="hint-pricing-ad_rate" label="Promoted listings">
                                Your ad rate if you promote listings — e.g. 3. Leave 0
                                if you don&apos;t run ads.
                              </Tooltip>
                            </label>
                            <div className="lj-input-suffix">
                              <input id="pricing-ad_rate" aria-describedby="hint-pricing-ad_rate" className="lj-input lj-mono" value={pricing.ad_rate} onChange={(e) => setP("ad_rate", e.target.value)} inputMode="decimal" />
                              <span>%</span>
                            </div>
                          </div>
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="pricing-other_deduction">
                              Other deductions
                              <Tooltip id="hint-pricing-other_deduction" label="Other deductions">
                                Anything else taken out of each payout as a share of
                                the price — financing repayments, extra overhead.
                              </Tooltip>
                            </label>
                            <div className="lj-input-suffix">
                              <input id="pricing-other_deduction" aria-describedby="hint-pricing-other_deduction" className="lj-input lj-mono" value={pricing.other_deduction} onChange={(e) => setP("other_deduction", e.target.value)} inputMode="decimal" />
                              <span>%</span>
                            </div>
                          </div>
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="pricing-source_buffer">
                              Cost buffer ×
                              <Tooltip id="hint-pricing-source_buffer" label="Cost buffer">
                                Multiplies the supplier price to cover costs you pay on
                                top of it — e.g. 1.07 if your supplier charges 7% tax.
                              </Tooltip>
                            </label>
                            <input id="pricing-source_buffer" aria-describedby="hint-pricing-source_buffer" className="lj-input lj-mono" value={pricing.source_buffer} onChange={(e) => setP("source_buffer", e.target.value)} inputMode="decimal" />
                          </div>
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="pricing-price_offset">
                              Fixed fee ({currentStore?.currency ?? "USD"})
                              <Tooltip id="hint-pricing-price_offset" label="Fixed fee">
                                Flat per-order cost — for example, an eBay per-order fee,
                                packaging, labels.
                              </Tooltip>
                            </label>
                            <input id="pricing-price_offset" aria-describedby="hint-pricing-price_offset" className="lj-input lj-mono" value={pricing.price_offset} onChange={(e) => setP("price_offset", e.target.value)} inputMode="decimal" />
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {pricing.strategy === "auto" && (
                  <div className="lj-calc">
                    <div className="lj-calc-head">
                      <h3>Automatic pricing <span className="lj-badge">Beta</span></h3>
                      <span className="lj-caption">
                        ListJet lists at the same fee-solved price as Profit mode
                        (13.6% eBay fee, 0.30 fixed fee, 15% target profit by
                        default). Real profit — after the order is placed with your
                        supplier and eBay pays out — will show here once order
                        automation ships. No orders are placed or funds moved
                        automatically yet.
                      </span>
                    </div>
                    <p className="lj-caption">
                      Want to fine-tune the fee rates ListJet uses? Switch to
                      <strong> Profit</strong> — your settings there carry over to Auto.
                    </p>
                  </div>
                )}
                </div>
                )}

                {pricingTab === "bulk" && (
                  <div className="lj-subpanel" role="tabpanel" id="pricing-panel-bulk" aria-labelledby="pricing-tab-bulk" tabIndex={0}>
                    <PricingControls.BulkAdjustments bulk={bulk} onBulkChange={setBulk} embedded />
                  </div>
                )}

                {pricingTab === "calculator" && (
                  <div className="lj-subpanel" role="tabpanel" id="pricing-panel-calculator" aria-labelledby="pricing-tab-calculator" tabIndex={0}>
                    <div className="lj-calc">
                      <div className="lj-calc-head">
                        <h3>eBay fee &amp; profit calculator</h3>
                        <span className="lj-caption">
                          Pick a category and eBay&apos;s real 2026 fees are applied for you —
                          final value fee, the per-order fee, promoted listings and
                          international — so you see true profit before you list.
                        </span>
                      </div>

                      {/* Fee drivers — category & store set the rate; no raw decimals. */}
                      <div className="lj-form-row lj-form-row-3">
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-category">
                            eBay category
                            <Tooltip id="hint-calc-category" label="eBay category">
                              Sets the final value fee. Most categories are ~13.6%; books &amp;
                              media are higher, heavy equipment far lower. Pick “Custom rate” to
                              type your own.
                            </Tooltip>
                          </label>
                          <span className="lj-select-wrap">
                            <select id="calc-category" aria-describedby="hint-calc-category" className="lj-select" value={calc.category}
                              onChange={(e) => setCalc((c) => ({ ...c, category: e.target.value }))}>
                              {calcCategoryList.map((c) => (
                                <option key={c.id} value={c.id}>{c.label}</option>
                              ))}
                            </select>
                          </span>
                        </div>
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-storeTier">
                            Store subscription
                            <Tooltip id="hint-calc-storeTier" label="Store subscription">
                              An eBay Store lowers the final value fee. The discount is
                              approximate — eBay&apos;s exact reduction depends on the category.
                            </Tooltip>
                          </label>
                          <span className="lj-select-wrap">
                            <select id="calc-storeTier" aria-describedby="hint-calc-storeTier" className="lj-select" value={calc.storeTier}
                              onChange={(e) => setCalc((c) => ({ ...c, storeTier: e.target.value }))}>
                              {STORE_TIERS.map((t) => (
                                <option key={t.id} value={t.id}>{t.label}</option>
                              ))}
                            </select>
                          </span>
                        </div>
                        {calc.category === "custom" ? (
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="calc-customFvf">Final value fee</label>
                            <div className="lj-input-suffix">
                              <input id="calc-customFvf" className="lj-input lj-mono" value={calc.customFvf} inputMode="decimal"
                                onChange={(e) => setCalc((c) => ({ ...c, customFvf: e.target.value }))} />
                              <span>%</span>
                            </div>
                          </div>
                        ) : (
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="calc-adRatePct">Promoted listings</label>
                            <div className="lj-input-suffix">
                              <input id="calc-adRatePct" className="lj-input lj-mono" value={calc.adRatePct} inputMode="decimal"
                                onChange={(e) => setCalc((c) => ({ ...c, adRatePct: e.target.value }))} />
                              <span>%</span>
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="lj-form-row lj-form-row-3">
                        {calc.category === "custom" && (
                          <div className="lj-field">
                            <label className="lj-field-label" htmlFor="calc-adRatePct">Promoted listings</label>
                            <div className="lj-input-suffix">
                              <input id="calc-adRatePct" className="lj-input lj-mono" value={calc.adRatePct} inputMode="decimal"
                                onChange={(e) => setCalc((c) => ({ ...c, adRatePct: e.target.value }))} />
                              <span>%</span>
                            </div>
                          </div>
                        )}
                        <div className="lj-field" style={{ justifyContent: "flex-end" }}>
                          <label className="lj-field-label lj-check-label">
                            <input type="checkbox" className="lj-check" checked={calc.international}
                              onChange={(e) => setCalc((c) => ({ ...c, international: e.target.checked }))} />
                            International sale (+1.65%)
                          </label>
                        </div>
                      </div>

                      {/* Sale + your costs */}
                      <div className="lj-form-row lj-form-row-4">
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-price">Sale price ({currentStore?.currency ?? "USD"})</label>
                          <input id="calc-price" className="lj-input lj-mono" value={calc.price} inputMode="decimal"
                            placeholder="0.00"
                            onChange={(e) => setCalc((c) => ({ ...c, price: e.target.value }))} />
                        </div>
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-shipCharged">Shipping charged ({currentStore?.currency ?? "USD"})</label>
                          <input id="calc-shipCharged" className="lj-input lj-mono" value={calc.shipCharged} inputMode="decimal"
                            onChange={(e) => setCalc((c) => ({ ...c, shipCharged: e.target.value }))} />
                        </div>
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-itemCost">Your item cost ({currentStore?.currency ?? "USD"})</label>
                          <input id="calc-itemCost" className="lj-input lj-mono" value={calc.itemCost} inputMode="decimal"
                            placeholder="0.00"
                            onChange={(e) => setCalc((c) => ({ ...c, itemCost: e.target.value }))} />
                        </div>
                        <div className="lj-field">
                          <label className="lj-field-label" htmlFor="calc-shipCost">Your shipping cost ({currentStore?.currency ?? "USD"})</label>
                          <input id="calc-shipCost" className="lj-input lj-mono" value={calc.shipCost} inputMode="decimal"
                            onChange={(e) => setCalc((c) => ({ ...c, shipCost: e.target.value }))} />
                        </div>
                      </div>

                      {(() => {
                        const r = calcResult;
                        if (!r) return <p className="lj-caption">Enter a sale price to see the breakdown.</p>;
                        const money = (n: number) => formatStoreCurrency(n, currentStore?.currency ?? "USD");
                        return (
                          <div className="lj-calc-out">
                            <div className="lj-calc-line"><span>eBay final value fee ({calcEffFvf.toFixed(2)}%)</span><strong>−{money(r.fvf)}</strong></div>
                            <div className="lj-calc-line"><span>Per-order fee</span><strong>−{money(r.perOrderFee)}</strong></div>
                            {r.promoted > 0 && <div className="lj-calc-line"><span>Promoted listings</span><strong>−{money(r.promoted)}</strong></div>}
                            {r.international > 0 && <div className="lj-calc-line"><span>International fee (1.65%)</span><strong>−{money(r.international)}</strong></div>}
                            {parseFloat(calc.itemCost) > 0 && <div className="lj-calc-line"><span>Item cost</span><strong>−{money(parseFloat(calc.itemCost))}</strong></div>}
                            {parseFloat(calc.shipCost) > 0 && <div className="lj-calc-line"><span>Shipping cost</span><strong>−{money(parseFloat(calc.shipCost))}</strong></div>}
                            <div className="lj-calc-line lj-calc-total">
                              <span>Net profit</span>
                              <strong className={r.netProfit >= 0 ? "pos" : "neg"}>{money(r.netProfit)}</strong>
                            </div>
                            <div className="lj-calc-meta">
                              <span>Total fees {money(r.totalFees)}</span>
                              <span>Margin {r.marginPct.toFixed(1)}%</span>
                              {r.roiPct !== null && <span>ROI {r.roiPct.toFixed(1)}%</span>}
                              {r.breakEvenPrice !== null && <span>Break-even {money(r.breakEvenPrice)}</span>}
                            </div>
                          </div>
                        );
                      })()}
                      <p className="lj-caption">
                        Rates are approximate 2026 figures; some categories tier by sale price —
                        confirm high-value items in eBay Seller Hub.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* ── 4 · Description design ── */}
            <section className="lj-tab-panel" role="tabpanel" id="setup-panel-design" aria-labelledby="setup-tab-design" tabIndex={0} hidden={activeTab !== "design"}>
              <div className="lj-tab-panel-head">
                <div className="lj-tab-panel-title">
                  <h2>Description design</h2>
                  <p>The look of the HTML description on every listing.</p>
                </div>
                <div className="lj-seg" role="group" aria-label="Description theme">
                  {(["dark", "light", "slate"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"

                      aria-pressed={descTheme === t}
                      className={`lj-seg-btn ${descTheme === t ? "active" : ""}`}
                      onClick={() => setDescTheme(t)}
                    >
                      {t[0].toUpperCase() + t.slice(1)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="lj-composer-fields">
                <div className="lj-form-row lj-form-row-3">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="descAccent">
                      Accent colour
                      <Tooltip label="Accent colour">
                        Optional — the highlight colour used for headings, the top
                        bar and checkmarks. Leave blank to use the theme&apos;s default.
                      </Tooltip>
                    </label>
                    <div className="lj-color-field">
                      <input
                        type="color"
                        className="lj-color-swatch"
                        value={descAccent || "#2dd4bf"}
                        onChange={(e) => setDescAccent(e.target.value)}
                        aria-label="Accent colour picker"
                      />
                      <input
                        id="descAccent"
                        className="lj-input lj-mono"
                        value={descAccent}
                        onChange={(e) => setDescAccent(e.target.value)}
                        placeholder="theme default"
                      />
                      {descAccent && (
                        <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={() => setDescAccent("")}>
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="descBg">
                      Background colour
                      <Tooltip label="Background colour">
                        Optional — the card background. A dark colour keeps the
                        listing readable on eBay&apos;s white page. Leave blank for
                        the theme&apos;s default.
                      </Tooltip>
                    </label>
                    <div className="lj-color-field">
                      <input
                        type="color"
                        className="lj-color-swatch"
                        value={descBg || "#0f172a"}
                        onChange={(e) => setDescBg(e.target.value)}
                        aria-label="Background colour picker"
                      />
                      <input
                        id="descBg"
                        className="lj-input lj-mono"
                        value={descBg}
                        onChange={(e) => setDescBg(e.target.value)}
                        placeholder="theme default"
                      />
                      {descBg && (
                        <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={() => setDescBg("")}>
                          Reset
                        </button>
                      )}
                    </div>
                  </div>
                </div>
                <p className="lj-caption">
                  Sets the look of the HTML description on each listing. Dark is the
                  default for better visibility on eBay. After generating, open any
                  listing&apos;s preview to see it. Custom colours override the preset.
                </p>
              </div>
            </section>

            {/* ── Action row ── */}
            <div className="lj-composer-foot">
              <span id="generation-form-error" role={error ? "alert" : undefined} className={`lj-composer-hint ${error ? "err" : ""}`}>{footHint}</span>
              {quotaRemaining !== null && (
                <span className="lj-caption lj-mono" style={{ flex: "0 0 auto", whiteSpace: "nowrap" }} title="Listings left in your plan this month">
                  {quotaRemaining.toLocaleString()} left this month
                </span>
              )}
              {/* Sits next to Generate rather than in Settings: the moment
                  you want to save these values is right after you've
                  finished tuning them, not on another page. */}
              <button
                className="lj-btn lj-btn-outline"
                onClick={saveStoreDefaults}
                disabled={savingDefaults || !currentStore}
                title={
                  currentStore
                    ? `Pre-fill this form with these settings every time you use ${currentStore.name}`
                    : "Select a store first"
                }
              >
                {savingDefaults ? "Saving…" : "Save as store defaults"}
              </button>
              <button
                className="lj-btn lj-btn-primary lj-btn-lg"
                onClick={() => generate()}
                disabled={generateDisabled}
              >
                {mode === "items" && checkingCount > 0
                  ? `Checking ${checkingCount}…`
                  : mode === "items"
                  ? `Preview listings${readyItems.length > 0 ? ` (${readyItems.length})` : ""}`
                  : "Preview listings"}
                <span className="lj-kbd">⌘↵</span>
              </button>
            </div>
          </div>

          <p className="lj-caption" style={{ textAlign: "center", marginTop: "var(--lj-s4)" }}>
            Nothing uploads itself — you'll review and can edit every listing first, then download the CSV and push it through eBay Seller Hub.
          </p>
        </div>
      )}
    </AppShell>
  );
}
