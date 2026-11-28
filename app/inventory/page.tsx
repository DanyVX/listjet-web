"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Papa from "papaparse";
import { useDialogFocus } from "@/lib/useDialogFocus";
import { confirmChunk } from "@/lib/import-progress";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { showToast } from "@/components/ToastHost";
import { useStore } from "@/lib/StoreContext";
import { supabaseBrowser } from "@/lib/supabase-browser";
import CsvEditTable from "@/components/inventory/CsvEditTable";
import { IconLayers, IconPlus, IconSearch, IconFile, IconUpload, IconX } from "@/components/Icons";

type ImportRow = { title: string; sku: string; price: string; quantity: string; category: string; notes: string };

function parsePrice(raw: string): number | null {
  if (!raw) return null;
  const n = parseFloat(raw.replace(/[^0-9.-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

type InventoryItem = {
  id: string;
  store_id: string;
  source: "listjet" | "manual";
  run_item_id: string | null;
  sku: string | null;
  title: string;
  price: number | null;
  quantity: number;
  category: string | null;
  category_name: string | null;
  image: string | null;
  status: "active" | "sold" | "ended";
  notes: string | null;
  created_at: string;
  source_item_id: string | null;
  source_price: number | null;
  last_checked_at: string | null;
  supplier_available: boolean | null;
  supplier_price: number | null;
};

type StatusFilter = "all" | "active" | "sold" | "ended";
type SourceFilter = "all" | "listjet" | "manual";

const PAGE_SIZE = 50;

async function authedFetch(path: string, init: RequestInit = {}) {
  const { data } = await supabaseBrowser.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session expired — please log in again.");
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || "Something went wrong. Please try again.");
  return body;
}

export default function InventoryPage() {
  const { currentStore, loading: storeLoading } = useStore();
  const [items, setItems] = useState<InventoryItem[] | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ title: "", sku: "", price: "", quantity: "1", category: "", notes: "" });
  const [editingCsvFor, setEditingCsvFor] = useState<InventoryItem | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [bulkChecking, setBulkChecking] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<{ total: number; imported: number; error: string } | null>(null);
  const importInputRef = useRef<HTMLInputElement>(null);
  const importDialogRef = useDialogFocus(() => { if (!importing) { setImportRows(null); setImportProgress(null); } }, importRows !== null);

  async function load() {
    if (!currentStore) {
      setItems([]);
      setTotal(0);
      return;
    }
    const offset = page * PAGE_SIZE;
    const { data, count } = await supabaseBrowser
      .from("inventory_items")
      .select("*", { count: "exact" })
      .eq("store_id", currentStore.id)
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    setItems((data as InventoryItem[]) ?? []);
    setTotal(count ?? 0);
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentStore?.id, page]);

  // Filters (and switching stores) operate on the query, so a change should
  // take the user back to page 1 rather than leaving them on a page that
  // may no longer exist.
  useEffect(() => {
    setPage(0);
  }, [statusFilter, sourceFilter, query, currentStore?.id]);

  const filtered = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    return items.filter((it) => {
      if (statusFilter !== "all" && it.status !== statusFilter) return false;
      if (sourceFilter !== "all" && it.source !== sourceFilter) return false;
      if (!q) return true;
      return (it.title || "").toLowerCase().includes(q) || (it.sku || "").toLowerCase().includes(q);
    });
  }, [items, statusFilter, sourceFilter, query]);

  const counts = useMemo(() => {
    const base = { all: items?.length ?? 0, active: 0, sold: 0, ended: 0 };
    items?.forEach((it) => { base[it.status]++; });
    return base;
  }, [items]);

  function resetForm() {
    setForm({ title: "", sku: "", price: "", quantity: "1", category: "", notes: "" });
    setAdding(false);
    setEditingId(null);
  }

  function toggleAddForm() {
    if (adding) {
      resetForm();
    } else {
      setEditingId(null);
      setAdding(true);
    }
  }

  function startEdit(item: InventoryItem) {
    setForm({
      title: item.title,
      sku: item.sku ?? "",
      price: item.price != null ? String(item.price) : "",
      quantity: String(item.quantity),
      category: item.category_name ?? "",
      notes: item.notes ?? "",
    });
    setEditingId(item.id);
    setAdding(true);
  }

  async function saveManualListing() {
    if (!currentStore) return;
    if (!form.title.trim()) {
      showToast("Title is required.", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        sku: form.sku.trim() || null,
        price: form.price ? parseFloat(form.price) : null,
        quantity: parseInt(form.quantity, 10) || 1,
        category_name: form.category.trim() || null,
        notes: form.notes.trim() || null,
      };
      if (editingId) {
        const { error } = await supabaseBrowser.from("inventory_items").update(payload).eq("id", editingId);
        if (error) throw new Error(error.message);
        showToast("Listing updated");
      } else {
        const { data: s } = await supabaseBrowser.auth.getSession();
        const userId = s.session?.user.id;
        if (!userId) throw new Error("Your session expired — please log in again.");
        const { error } = await supabaseBrowser.from("inventory_items").insert({
          store_id: currentStore.id,
          user_id: userId,
          source: "manual",
          status: "active",
          ...payload,
        });
        if (error) throw new Error(error.message);
        showToast("Listing added");
      }
      resetForm();
      await load();
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Could not save the listing.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function deleteItem(item: InventoryItem) {
    setDeletingId(item.id);
    // Optimistic — matches setStatus()'s existing pattern in this file.
    setItems((prev) => prev?.filter((it) => it.id !== item.id) ?? prev);
    // A manually-added row is plain RLS-scoped data — the direct client
    // delete already used here is fine. A ListJet-sourced row also has a
    // matching dedupe_seen_items entry blocking it from ever being
    // regenerated, and that table is service-role only (no RLS policies —
    // see supabase-migration-dedupe-registry.sql), so clearing it has to
    // go through the API route instead of a direct client call.
    let error: { message: string } | null = null;
    if (item.source === "listjet") {
      try {
        await authedFetch("/api/inventory/delete", {
          method: "POST",
          body: JSON.stringify({ inventory_item_id: item.id }),
        });
      } catch (e) {
        error = { message: e instanceof Error ? e.message : "Could not delete the listing." };
      }
    } else {
      const { error: deleteError } = await supabaseBrowser.from("inventory_items").delete().eq("id", item.id);
      error = deleteError;
    }
    setConfirmDeleteId(null);
    setDeletingId(null);
    if (error) {
      showToast("Could not delete the listing.", "error");
      await load();
    } else {
      showToast(
        item.source === "listjet"
          ? "Listing deleted — it's no longer excluded from future generations"
          : "Listing deleted"
      );
    }
  }

  async function setStatus(item: InventoryItem, status: InventoryItem["status"]) {
    // Optimistic — this table is meant to be edited freely, and a failed
    // write here is rare enough not to be worth a loading state per row.
    setItems((prev) => prev?.map((it) => (it.id === item.id ? { ...it, status } : it)) ?? prev);
    const { error } = await supabaseBrowser.from("inventory_items").update({ status }).eq("id", item.id);
    if (error) {
      showToast("Could not update status.", "error");
      await load();
    }
  }

  // Re-checks a listing's ORIGINAL supplier item (not the customer's own
  // eBay account — same read-only Browse API lookup /tool already uses).
  // Manual-trigger only, never a background poll. Returns the outcome so
  // checkAllSuppliers() can summarize without re-reading (possibly stale,
  // within the same closure) React state.
  async function checkSupplier(item: InventoryItem): Promise<"available" | "unavailable" | "error"> {
    if (!currentStore || !item.source_item_id) return "error";
    setCheckingId(item.id);
    try {
      const data = await authedFetch("/api/preview-item", {
        method: "POST",
        body: JSON.stringify({ item_id: item.source_item_id, store_id: currentStore.id }),
      });
      const patch = data.ok
        ? { last_checked_at: new Date().toISOString(), supplier_available: true, supplier_price: data.price ?? null }
        : { last_checked_at: new Date().toISOString(), supplier_available: false, supplier_price: null };
      const { error } = await supabaseBrowser.from("inventory_items").update(patch).eq("id", item.id);
      if (error) throw new Error(error.message);
      setItems((prev) => prev?.map((it) => (it.id === item.id ? { ...it, ...patch } : it)) ?? prev);
      return data.ok ? "available" : "unavailable";
    } catch (e) {
      // Transient failure (rate limit, eBay unavailable, etc.) — leave the
      // stored availability alone rather than recording a false "gone".
      showToast(e instanceof Error ? e.message : "Couldn't reach the supplier lookup.", "error");
      return "error";
    } finally {
      setCheckingId(null);
    }
  }

  async function checkAllSuppliers() {
    const eligible = filtered.filter((it) => it.source === "listjet" && it.source_item_id);
    if (eligible.length === 0) return;
    setBulkChecking(true);
    let unavailableCount = 0;
    for (const it of eligible) {
      const result = await checkSupplier(it);
      if (result === "unavailable") unavailableCount++;
      // /api/preview-item is rate-limited to 60/min/IP — a short gap between
      // calls keeps a full-page bulk check comfortably under that.
      await new Promise((r) => setTimeout(r, 1100));
    }
    setBulkChecking(false);
    showToast(
      unavailableCount > 0
        ? `Checked ${eligible.length} listing${eligible.length === 1 ? "" : "s"} — ${unavailableCount} no longer available.`
        : `Checked ${eligible.length} listing${eligible.length === 1 ? "" : "s"} — all still available.`
    );
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // clear so re-selecting the same file re-fires onChange
    if (!file) return;
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (results) => {
        const rows: ImportRow[] = results.data.map((r) => ({
          title: (r.title || "").trim(),
          sku: (r.sku || "").trim(),
          price: (r.price || "").trim(),
          quantity: (r.quantity || "").trim(),
          category: (r.category || "").trim(),
          notes: (r.notes || "").trim(),
        }));
        if (rows.length === 0) {
          showToast("That CSV didn't have any rows.", "error");
          return;
        }
        setImportRows(rows);
      },
      error: () => showToast("Couldn't read that file — make sure it's a CSV.", "error"),
    });
  }

  async function confirmImport() {
    if (!currentStore || !importRows) return;
    const valid = importRows.filter((r) => r.title);
    if (valid.length === 0) return;
    setImporting(true);
    let succeeded = 0;
    const previous = importProgress?.imported ?? 0;
    const total = importProgress?.total ?? valid.length;
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const userId = s.session?.user.id;
      if (!userId) throw new Error("Your session expired — please log in again.");
      const payload = valid.map((r) => ({
        store_id: currentStore.id,
        user_id: userId,
        source: "manual" as const,
        status: "active" as const,
        title: r.title,
        sku: r.sku || null,
        price: parsePrice(r.price),
        quantity: parseInt(r.quantity, 10) || 1,
        category_name: r.category || null,
        notes: r.notes || null,
      }));
      // Chunked so a large catalog import doesn't ride on one oversized request.
      const CHUNK = 500;
      for (let i = 0; i < payload.length; i += CHUNK) {
        const { error } = await supabaseBrowser.from("inventory_items").insert(payload.slice(i, i + CHUNK));
        if (error) throw new Error(error.message);
        succeeded += Math.min(CHUNK, payload.length - i);
      }
      setImportProgress(null);
      showToast(`Imported ${valid.length} listing${valid.length === 1 ? "" : "s"}.`);
      setImportRows(null);
      await load();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Import failed.";
      const next = confirmChunk({ total, imported: previous, unconfirmed: valid }, succeeded);
      setImportRows(next.unconfirmed);
      setImportProgress({ total: next.total, imported: next.imported, error: message });
      await load();
    } finally {
      setImporting(false);
    }
  }

  const noStore = !storeLoading && !currentStore;

  return (
    <AppShell
      title="Inventory"
      actions={
        currentStore ? (
          <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
            <button
              className="lj-btn lj-btn-outline lj-btn-sm"
              onClick={() => importInputRef.current?.click()}
              title="Columns: Title (required), SKU, Price, Quantity, Category, Notes — any order, header names case-insensitive"
            >
              <IconUpload /> Import CSV
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".csv,text/csv"
              onChange={handleImportFile}
              style={{ display: "none" }}
              aria-hidden="true"
              tabIndex={-1}
            />
            <button className="lj-btn lj-btn-primary lj-btn-sm" onClick={toggleAddForm}>
              <IconPlus /> Add listing
            </button>
          </div>
        ) : undefined
      }
    >
      <p className="lj-page-intro">
        Everything in <strong>{currentStore?.name ?? "this store"}</strong>
        {currentStore && (
          <span className="lj-badge lj-badge-neutral plain" style={{ marginLeft: 8, verticalAlign: "middle" }}>
            {currentStore.marketplace === "EBAY_GB" ? "eBay UK" : currentStore.marketplace === "EBAY_US" ? "eBay US" : currentStore.marketplace}
          </span>
        )}
        {" "}— listings ListJet generated, plus
        anything you add yourself, so this reflects your whole store, not just what came through ListJet.
      </p>

      {noStore ? (
        <EmptyState
          icon={<IconLayers />}
          title="No store selected"
          description="Create or select a store to see its inventory."
          actionLabel="Go to Stores"
          actionHref="/stores"
        />
      ) : (
        <>
          {adding && (
            <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
              <div className="lj-card-head"><h2 className="lj-h2">{editingId ? "Edit listing" : "Add a listing manually"}</h2></div>
              <div className="lj-card-section">
                <div className="lj-composer-fields">
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-title">Title</label>
                    <input
                      id="inv-title"
                      className="lj-input"
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      maxLength={200}
                      autoFocus
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-sku">SKU (optional)</label>
                    <input
                      id="inv-sku"
                      className="lj-input"
                      value={form.sku}
                      onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                      maxLength={80}
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-price">Price</label>
                    <input
                      id="inv-price"
                      className="lj-input"
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      inputMode="decimal"
                      placeholder="19.99"
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-qty">Quantity</label>
                    <input
                      id="inv-qty"
                      className="lj-input"
                      value={form.quantity}
                      onChange={(e) => setForm((f) => ({ ...f, quantity: e.target.value }))}
                      inputMode="numeric"
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-cat">Category (optional)</label>
                    <input
                      id="inv-cat"
                      className="lj-input"
                      value={form.category}
                      onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                      maxLength={120}
                    />
                  </div>
                  <div className="lj-field">
                    <label className="lj-field-label" htmlFor="inv-notes">Notes (optional)</label>
                    <input
                      id="inv-notes"
                      className="lj-input"
                      value={form.notes}
                      onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                      maxLength={280}
                    />
                  </div>
                </div>
              </div>
              <div className="lj-card-foot">
                <button className="lj-btn lj-btn-primary" onClick={saveManualListing} disabled={saving}>
                  {saving ? "Saving…" : editingId ? "Save changes" : "Add listing"}
                </button>
                <button className="lj-btn lj-btn-outline" onClick={resetForm} disabled={saving}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {items === null ? (
            <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
              {[0, 1, 2].map((i) => (
                <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<IconLayers />}
              title="No inventory yet"
              description="Generate listings for this store, or add one manually, and it'll show up here."
              actionLabel="Generate listings"
              actionHref="/tool"
            />
          ) : (
            <>
              <div className="lj-toolbar">
                <label style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                  <span style={{ position: "absolute", left: 8, display: "grid", placeItems: "center", color: "var(--lj-faint)" }}>
                    <IconSearch />
                  </span>
                  <input
                    type="text"
                    className="lj-input"
                    style={{ width: 220, paddingLeft: 30 }}
                    placeholder="Search title or SKU…"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    aria-label="Search inventory"
                  />
                </label>
                <div className="lj-seg" role="group" aria-label="Filter by status">
                  {([
                    { key: "all", label: "All", count: counts.all },
                    { key: "active", label: "Active", count: counts.active },
                    { key: "sold", label: "Sold", count: counts.sold },
                    { key: "ended", label: "Ended", count: counts.ended },
                  ] as const).map((f) => (
                    <button
                      key={f.key}
                      type="button"
                                            aria-pressed={statusFilter === f.key}
                      className={`lj-seg-btn ${statusFilter === f.key ? "active" : ""}`}
                      onClick={() => setStatusFilter(f.key)}
                    >
                      {f.label} <span className="lj-seg-count">{f.count}</span>
                    </button>
                  ))}
                </div>
                <span className="lj-toolbar-spacer" />
                <span className="lj-select-wrap">
                  <select
                    className="lj-select"
                    style={{ width: "auto", height: 28, fontSize: "var(--lj-fs-sm)" }}
                    value={sourceFilter}
                    onChange={(e) => setSourceFilter(e.target.value as SourceFilter)}
                    aria-label="Filter by source"
                  >
                    <option value="all">All sources</option>
                    <option value="listjet">ListJet-generated</option>
                    <option value="manual">Added manually</option>
                  </select>
                </span>
                <button
                  type="button"
                  className="lj-btn lj-btn-outline lj-btn-sm"
                  disabled={bulkChecking || filtered.filter((it) => it.source === "listjet" && it.source_item_id).length === 0}
                  onClick={checkAllSuppliers}
                  title="Re-check the supplier listing behind every ListJet-sourced item on this page"
                >
                  {bulkChecking ? (<><span className="lj-spinner" />Checking…</>) : "Check suppliers"}
                </button>
              </div>

              {filtered.length === 0 ? (
                <EmptyState icon={<IconSearch />} title="No matches" description="Try a different search or filter." />
              ) : (
                <div className="lj-table-wrap">
                  <div className="lj-table-scroll">
                    <table className="lj-table">
                      <thead>
                        <tr>
                          <th>Listing</th>
                          <th className="num">Price</th>
                          <th className="num">Qty</th>
                          <th>Source</th>
                          <th>Status</th>
                          <th>Supplier</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((it) => (
                          <tr key={it.id}>
                            <td title={it.notes || undefined}>
                              <div className="lj-cell-main">{it.title}</div>
                              <div className="lj-cell-sub">{it.sku || "—"} {it.category_name ? `· ${it.category_name}` : ""}</div>
                            </td>
                            <td className="num">{it.price != null ? it.price.toFixed(2) : "—"}</td>
                            <td className="num">{it.quantity}</td>
                            <td>
                              <span className="lj-badge lj-badge-neutral plain">
                                {it.source === "listjet" ? "ListJet" : "Manual"}
                              </span>
                            </td>
                            <td>
                              <span className="lj-select-wrap">
                                <select
                                  className="lj-select"
                                  style={{ width: "auto", height: 28, fontSize: "var(--lj-fs-sm)" }}
                                  value={it.status}
                                  onChange={(e) => setStatus(it, e.target.value as InventoryItem["status"])}
                                  aria-label={`Status for ${it.title}`}
                                >
                                  <option value="active">Active</option>
                                  <option value="sold">Sold</option>
                                  <option value="ended">Ended</option>
                                </select>
                              </span>
                            </td>
                            <td>
                              {it.source === "listjet" && it.source_item_id ? (
                                <div style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)" }}>
                                  <span
                                    title={
                                      it.last_checked_at
                                        ? `Checked ${new Date(it.last_checked_at).toLocaleString()}${it.supplier_price != null ? ` — supplier price ${it.supplier_price.toFixed(2)}` : ""}`
                                        : undefined
                                    }
                                  >
                                    {!it.last_checked_at ? (
                                      <span className="lj-caption">Not checked</span>
                                    ) : it.supplier_available === false ? (
                                      <span className="lj-badge lj-badge-err">Unavailable</span>
                                    ) : it.supplier_price != null && it.source_price != null &&
                                      Math.abs(it.supplier_price - it.source_price) >= 0.01 ? (
                                      <span className="lj-badge lj-badge-warn">
                                        {it.supplier_price > it.source_price ? "Price up" : "Price down"}
                                      </span>
                                    ) : (
                                      <span className="lj-badge lj-badge-ok">OK</span>
                                    )}
                                  </span>
                                  <button
                                    type="button"
                                    className="lj-btn lj-btn-outline lj-btn-sm"
                                    onClick={() => checkSupplier(it)}
                                    disabled={checkingId === it.id || bulkChecking}
                                  >
                                    {checkingId === it.id ? "…" : "Check"}
                                  </button>
                                </div>
                              ) : (
                                <span className="lj-caption">—</span>
                              )}
                            </td>
                            <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                              {confirmDeleteId === it.id ? (
                                <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--lj-s2)" }}>
                                  <span className="lj-caption" style={{ whiteSpace: "nowrap" }}>
                                    {it.source === "listjet" ? "Allow re-listing?" : "Delete?"}
                                  </span>
                                  <button
                                    type="button"
                                    className="lj-btn lj-btn-danger lj-btn-sm"
                                    onClick={() => deleteItem(it)}
                                    disabled={deletingId === it.id}
                                  >
                                    {deletingId === it.id ? "…" : "Yes, delete"}
                                  </button>
                                  <button
                                    type="button"
                                    className="lj-btn lj-btn-outline lj-btn-sm"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <span style={{ display: "inline-flex", gap: "var(--lj-s2)" }}>
                                  {it.source === "listjet" && it.run_item_id && (
                                    <button
                                      type="button"
                                      className="lj-btn lj-btn-outline lj-btn-sm"
                                      onClick={() => setEditingCsvFor(it)}
                                    >
                                      <IconFile /> Edit via CSV
                                    </button>
                                  )}
                                  {it.source === "manual" && (
                                    <button
                                      type="button"
                                      className="lj-btn lj-btn-outline lj-btn-sm"
                                      onClick={() => startEdit(it)}
                                    >
                                      Edit
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    className="lj-btn lj-btn-danger lj-btn-sm"
                                    onClick={() => setConfirmDeleteId(it.id)}
                                  >
                                    Delete
                                  </button>
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              <div className="lj-toolbar" style={{ justifyContent: "space-between" }}>
                <span className="lj-caption">
                  {total > 0
                    ? `Showing ${page * PAGE_SIZE + 1}–${Math.min(total, page * PAGE_SIZE + PAGE_SIZE)} of ${total}`
                    : "No inventory"}
                </span>
                <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
                  <button
                    type="button"
                    className="lj-btn lj-btn-outline lj-btn-sm"
                    disabled={page === 0}
                    onClick={() => setPage((p) => Math.max(0, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="lj-btn lj-btn-outline lj-btn-sm"
                    disabled={(page + 1) * PAGE_SIZE >= total}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {editingCsvFor && (
        <CsvEditTable
          item={editingCsvFor}
          onClose={() => setEditingCsvFor(null)}
          onSaved={() => {
            setEditingCsvFor(null);
            load();
          }}
        />
      )}

      {importRows && (() => {
        const missingTitle = importRows.filter((r) => !r.title).length;
        const validCount = importRows.length - missingTitle;
        return (
          <div
            className="lj-layer-scrim"
            onClick={() => !importing && setImportRows(null)}
            style={{ display: "grid", placeItems: "center", zIndex: 50 }}
          >
            <div
              className="lj-card" ref={importDialogRef} role="dialog" aria-modal="true" aria-labelledby="inventory-import-title" tabIndex={-1}
              style={{ width: "min(680px, 92vw)", maxHeight: "85vh", overflow: "auto" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="lj-card-head">
                <h2 id="inventory-import-title" className="lj-h2">{importProgress ? "Import interrupted" : "Import preview"}</h2>
                <button type="button" className="lj-icon-btn" aria-label="Close" onClick={() => setImportRows(null)} disabled={importing}>
                  <IconX />
                </button>
              </div>
              <div className="lj-card-section">
                {importProgress && <p role="alert">{importProgress.imported} of {importProgress.total} rows confirmed imported. {importRows.length} rows were not confirmed. {importProgress.error} Check for duplicates before retrying if the connection failed.</p>}
                <p className="lj-caption">
                  {importRows.length} row{importRows.length === 1 ? "" : "s"} found — {validCount} will be imported
                  {missingTitle > 0 ? `, ${missingTitle} skipped (missing a title)` : ""}.
                  New rows are added as manual listings; nothing existing is changed.
                </p>
                <div className="lj-table-wrap" style={{ marginTop: "var(--lj-s3)" }}>
                  <div className="lj-table-scroll" style={{ maxHeight: 280 }}>
                    <table className="lj-table">
                      <thead>
                        <tr>
                          <th>Title</th>
                          <th>SKU</th>
                          <th className="num">Price</th>
                          <th className="num">Qty</th>
                          <th>Category</th>
                        </tr>
                      </thead>
                      <tbody>
                        {importRows.slice(0, 20).map((r, i) => (
                          <tr key={i} style={!r.title ? { opacity: 0.5 } : undefined}>
                            <td>{r.title || <em>missing title — skipped</em>}</td>
                            <td>{r.sku || "—"}</td>
                            <td className="num">{r.price || "—"}</td>
                            <td className="num">{r.quantity || "1"}</td>
                            <td>{r.category || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                {importRows.length > 20 && (
                  <p className="lj-caption" style={{ marginTop: "var(--lj-s2)" }}>
                    + {importRows.length - 20} more row{importRows.length - 20 === 1 ? "" : "s"} not shown, but included in the import.
                  </p>
                )}
              </div>
              <div className="lj-card-foot">
                <button className="lj-btn lj-btn-primary" onClick={confirmImport} disabled={importing || validCount === 0}>
                  {importing ? "Importing…" : importProgress ? "Retry unconfirmed rows only" : `Import ${validCount} listing${validCount === 1 ? "" : "s"}`}
                </button>
                <button className="lj-btn lj-btn-outline" onClick={() => { setImportRows(null); setImportProgress(null); }} disabled={importing}>
                  Cancel
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </AppShell>
  );
}
