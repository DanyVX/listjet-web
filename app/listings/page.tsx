"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { IconList, IconSearch } from "@/components/Icons";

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
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    async function load() {
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) { setRuns([]); return; }
      const { data } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, total_value, created_at")
        .order("created_at", { ascending: false })
        .limit(50);
      setRuns((data as Run[]) ?? []);
    }
    load();
  }, []);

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

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="text-h1">Listings</h1>
        <p className="text-body">Every batch you generate shows up here — filter, sort, and select to review at a glance.</p>
      </div>

      {runs === null ? (
        <div className="row-list">
          {[0, 1, 2].map((i) => (
            <div className="row" key={i}>
              <div className="skel skel-line" style={{ width: "40%" }} />
            </div>
          ))}
        </div>
      ) : runs.length === 0 ? (
        <div className="empty">
          <div className="empty-ico"><IconList /></div>
          <h3>No listings yet</h3>
          <p>Generate your first batch and it will show up here, ready to review and export.</p>
          <Link href="/tool" className="btn btn-primary btn-lg">Generate listings</Link>
        </div>
      ) : (
        <>
          <div className="runs-toolbar">
            <label className="runs-search">
              <IconSearch />
              <input
                type="text"
                placeholder="Search keyword or supplier…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search listings"
              />
            </label>
            <div className="runs-chips">
              <button type="button" className={`runs-chip ${status === "all" ? "active" : ""}`} onClick={() => setStatus("all")}>All {counts.all}</button>
              <button type="button" className={`runs-chip ${status === "ok" ? "active" : ""}`} onClick={() => setStatus("ok")}>Ready {counts.ok}</button>
              <button type="button" className={`runs-chip ${status === "warn" ? "active" : ""}`} onClick={() => setStatus("warn")}>Warnings {counts.warn}</button>
              <button type="button" className={`runs-chip ${status === "err" ? "active" : ""}`} onClick={() => setStatus("err")}>Blocking {counts.err}</button>
            </div>
            <select className="runs-sort" value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label="Sort listings">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="rows">Most listings</option>
              <option value="value">Highest value</option>
            </select>
          </div>

          {selected.size > 0 && (
            <div className="runs-bulk-bar">
              <span className="runs-bulk-count">{selected.size} selected</span>
              <button type="button" className="btn btn-secondary btn-sm" onClick={copyKeywords}>
                {copied ? "Copied ✓" : "Copy keywords"}
              </button>
              <button type="button" className="runs-bulk-clear" onClick={clearSelection}>Clear</button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="empty">
              <div className="empty-ico"><IconSearch /></div>
              <h3>No matches</h3>
              <p>Try a different search term or clear the status filter.</p>
            </div>
          ) : (
            <div className="runs-grid" ref={gridRef} onKeyDown={handleKeyDown}>
              <div className="runs-grid-head">
                <span />
                <span>Batch</span>
                <span className="runs-col-num">Rows</span>
                <span className="runs-col-num">Value</span>
                <span>Status</span>
                <span className="runs-col-time">When</span>
              </div>
              {filtered.map((r) => {
                const st = statusOf(r);
                return (
                  <div
                    key={r.id}
                    className={`runs-row ${selected.has(r.id) ? "selected" : ""} ${activeId === r.id ? "active" : ""}`}
                    tabIndex={0}
                    onFocus={() => setActiveId(r.id)}
                    onClick={() => toggleRow(r.id)}
                  >
                    <span className="runs-col-check" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="checkbox"
                        checked={selected.has(r.id)}
                        onChange={() => toggleRow(r.id)}
                        aria-label={`Select ${r.keyword || "batch"}`}
                      />
                    </span>
                    <span className="runs-col-title">
                      <div className="runs-cell-title">{r.keyword || "Untitled batch"}</div>
                      <div className="runs-cell-sub">{r.supplier || "—"}</div>
                    </span>
                    <span className="runs-col-num mono">{r.rows}</span>
                    <span className="runs-col-num mono">{r.total_value ? `$${r.total_value.toLocaleString()}` : "—"}</span>
                    <span className="runs-col-status">
                      {st === "ok" && <span className="badge-pill ok">Ready</span>}
                      {st === "warn" && <span className="badge-pill warn">{r.warning_count} to review</span>}
                      {st === "err" && <span className="badge-pill" style={{ background: "rgba(220,38,38,0.12)", color: "var(--error)" }}>{r.critical_count} blocking</span>}
                    </span>
                    <span className="runs-col-time">{timeAgo(r.created_at)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
