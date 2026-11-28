"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { formatStoreCurrency } from "@/lib/currency";
import { useSearchParams } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useStore } from "@/lib/StoreContext";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { IconList, IconSearch, IconPlus } from "@/components/Icons";

type Run = {
  id: string;
  keyword: string | null;
  supplier: string | null;
  rows: number;
  warning_count: number;
  critical_count: number;
  total_value: number | null;
  created_at: string;
};

type StatusFilter = "all" | "ok" | "warn" | "err";
type SortMode = "newest" | "oldest" | "rows" | "value";

const PAGE_SIZE = 50;

function timeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.round(ms / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function statusOf(r: Run): "ok" | "warn" | "err" {
  return r.critical_count > 0 ? "err" : r.warning_count > 0 ? "warn" : "ok";
}

export default function ListingsPage() {
  return (
    <Suspense fallback={null}>
      <ListingsPageInner />
    </Suspense>
  );
}

function ListingsPageInner() {
  const searchParams = useSearchParams();
  const { currentStore } = useStore();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    async function load() {
      if (!currentStore) { setRuns([]); setTotal(0); return; }
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) { setRuns([]); return; }
      const offset = page * PAGE_SIZE;
      const { data, count } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, total_value, created_at", { count: "exact" })
        .eq("store_id", currentStore.id)
        .order("created_at", { ascending: false })
        .range(offset, offset + PAGE_SIZE - 1);
      setRuns((data as Run[]) ?? []);
      setTotal(count ?? 0);
    }
    load();
  }, [page, currentStore?.id]);

  // Filters (and switching stores) operate on the query, so a change should
  // take the user back to page 1 rather than leaving them on a page that
  // may no longer exist.
  useEffect(() => {
    setPage(0);
  }, [query, status, currentStore?.id]);

  const filtered = useMemo(() => {
    if (!runs) return [];
    const q = query.trim().toLowerCase();
    let rows = runs.filter((r) => {
      if (status !== "all" && statusOf(r) !== status) return false;
      if (!q) return true;
      return (r.keyword ?? "").toLowerCase().includes(q) || (r.supplier ?? "").toLowerCase().includes(q);
    });
    rows = [...rows].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "rows":
          return b.rows - a.rows;
        case "value":
          return (b.total_value ?? 0) - (a.total_value ?? 0);
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });
    return rows;
  }, [runs, query, status, sort]);

  const counts = useMemo(() => {
    const base = { all: runs?.length ?? 0, ok: 0, warn: 0, err: 0 };
    runs?.forEach((r) => { base[statusOf(r)]++; });
    return base;
  }, [runs]);

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function copyKeywords() {
    const rows = filtered.filter((r) => selected.has(r.id));
    const text = rows.map((r) => r.keyword || "Untitled batch").join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard unavailable — non-critical.
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (filtered.length === 0) return;
    const idx = activeId == null ? -1 : filtered.findIndex((r) => r.id === activeId);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveId(filtered[Math.min(filtered.length - 1, idx + 1)].id);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveId(filtered[Math.max(0, idx - 1)].id);
    } else if (e.key === "Enter" && activeId != null) {
      e.preventDefault();
      toggleRow(activeId);
    } else if (e.key === "Escape") {
      clearSelection();
    }
  }

  const FILTERS: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: "All", count: counts.all },
    { key: "ok", label: "Ready", count: counts.ok },
    { key: "warn", label: "Warnings", count: counts.warn },
    { key: "err", label: "Blocking", count: counts.err },
  ];

  return (
    <AppShell
      title="Listings"
      actions={
        <Link href="/tool" className="lj-btn lj-btn-primary lj-btn-sm">
          <IconPlus /> New batch
        </Link>
      }
    >
      <p className="lj-page-intro">
        Every batch you&apos;ve run, so you can review anything that was flagged and
        drill into a run&apos;s details. Just need to re-download a file?
        That&apos;s on the <Link href="/exports">Exports</Link> page.
      </p>

      {runs === null ? (
        <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
          {[0, 1, 2].map((i) => (
            <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
          ))}
        </div>
      ) : runs.length === 0 ? (
        <EmptyState
          icon={<IconList />}
          title="No listings yet"
          description="Generate your first batch and it will show up here, ready to review and export."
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
                style={{ width: 240, paddingLeft: 30 }}
                placeholder="Search keyword or supplier…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search listings"
              />
            </label>
            <div className="lj-seg" role="group" aria-label="Filter by status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                                    aria-pressed={status === f.key}
                  className={`lj-seg-btn ${status === f.key ? "active" : ""}`}
                  onClick={() => setStatus(f.key)}
                >
                  {f.label} <span className="lj-seg-count">{f.count}</span>
                </button>
              ))}
            </div>
            <span className="lj-toolbar-spacer" />
            <span className="lj-select-wrap">
              <select className="lj-select" style={{ width: "auto", height: 28, fontSize: "var(--lj-fs-sm)" }} value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label="Sort listings">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="rows">Most listings</option>
                <option value="value">Highest value</option>
              </select>
            </span>
          </div>

          {selected.size > 0 ? (
            <div className="lj-bulkbar">
              <strong>{selected.size} selected</strong>
              <button type="button" className="lj-btn lj-btn-outline lj-btn-sm" onClick={copyKeywords}>
                {copied ? "Copied ✓" : "Copy keywords"}
              </button>
              <span className="lj-toolbar-spacer" />
              <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={clearSelection}>Clear</button>
            </div>
          ) : (
            <p className="lj-caption" style={{ margin: "0 0 var(--lj-s2)" }}>
              Click a row or its checkbox to select batches for bulk actions.
            </p>
          )}

          {filtered.length === 0 ? (
            <EmptyState
              icon={<IconSearch />}
              title="No matches"
              description="Try a different search term or clear the status filter."
            />
          ) : (
            <div className="lj-table-wrap">
              <div className="lj-table-scroll" onKeyDown={handleKeyDown}>
                <table className="lj-table">
                  <thead>
                    <tr>
                      <th className="lj-cell-check" />
                      <th>Batch</th>
                      <th className="num">Rows</th>
                      <th className="num">Value</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>When</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => {
                      const st = statusOf(r);
                      return (
                        <tr
                          key={r.id}
                          className={[selected.has(r.id) ? "is-selected" : "", activeId === r.id ? "is-active" : ""].filter(Boolean).join(" ")}
                          tabIndex={0}
                          onFocus={() => setActiveId(r.id)}
                          onClick={() => toggleRow(r.id)}
                        >
                          <td className="lj-cell-check" onClick={(e) => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              className="lj-check"
                              checked={selected.has(r.id)}
                              onChange={() => toggleRow(r.id)}
                              aria-label={`Select ${r.keyword || "batch"}`}
                            />
                          </td>
                          <td>
                            <div className="lj-cell-main">{r.keyword || "Untitled batch"}</div>
                            <div className="lj-cell-sub">{r.supplier || "—"}</div>
                          </td>
                          <td className="num">{r.rows}</td>
                          <td className="num">{r.total_value ? formatStoreCurrency(r.total_value, currentStore?.currency ?? "USD") : "—"}</td>
                          <td>
                            {st === "ok" && <span className="lj-badge lj-badge-ok">Ready</span>}
                            {st === "warn" && <span className="lj-badge lj-badge-warn">{r.warning_count} to review</span>}
                            {st === "err" && <span className="lj-badge lj-badge-err">{r.critical_count} blocking</span>}
                          </td>
                          <td className="lj-cell-time" style={{ textAlign: "right" }}>{timeAgo(r.created_at)}</td>
                          <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                            <Link href={`/listings/${r.id}`} className="lj-link-quiet" style={{ fontSize: "var(--lj-fs-sm)" }}>Open →</Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="lj-toolbar" style={{ justifyContent: "space-between" }}>
            <span className="lj-caption">
              {total > 0
                ? `Showing ${page * PAGE_SIZE + 1}–${Math.min(total, page * PAGE_SIZE + PAGE_SIZE)} of ${total}`
                : "No listings"}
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
    </AppShell>
  );
}
