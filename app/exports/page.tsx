"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { IconDownload, IconSearch } from "@/components/Icons";

type Run = {
  id: string;
  keyword: string | null;
  supplier: string | null;
  rows: number;
  warning_count: number;
  critical_count: number;
  csv_size_bytes: number | null;
  created_at: string;
};

type StatusFilter = "all" | "clean" | "issues";
type SortMode = "newest" | "oldest" | "rows" | "size";

function fmtBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ExportsPage() {
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) { setRuns([]); return; }
      const { data } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, csv_size_bytes, created_at")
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
      if (status === "clean" && r.critical_count > 0) return false;
      if (status === "issues" && r.critical_count === 0) return false;
      if (!q) return true;
      return (r.keyword ?? "").toLowerCase().includes(q) || (r.supplier ?? "").toLowerCase().includes(q);
    });
    rows = [...rows].sort((a, b) => {
      switch (sort) {
        case "oldest":
          return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        case "rows":
          return b.rows - a.rows;
        case "size":
          return (b.csv_size_bytes ?? 0) - (a.csv_size_bytes ?? 0);
        default:
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      }
    });
    return rows;
  }, [runs, query, status, sort]);

  const counts = useMemo(() => {
    const base = { all: runs?.length ?? 0, clean: 0, issues: 0 };
    runs?.forEach((r) => { r.critical_count > 0 ? base.issues++ : base.clean++; });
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
        <h1 className="text-h1">Exports</h1>
        <p className="text-body">A record of every CSV you&apos;ve generated. Files download at generation time — re-run a batch here to produce a fresh CSV.</p>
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
          <div className="empty-ico"><IconDownload /></div>
          <h3>No exports yet</h3>
          <p>Exports will appear here after your first listing run.</p>
          <Link href="/tool" className="btn btn-primary btn-lg">Start a run</Link>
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
                aria-label="Search exports"
              />
            </label>
            <div className="runs-chips">
              <button type="button" className={`runs-chip ${status === "all" ? "active" : ""}`} onClick={() => setStatus("all")}>All {counts.all}</button>
              <button type="button" className={`runs-chip ${status === "clean" ? "active" : ""}`} onClick={() => setStatus("clean")}>Clean {counts.clean}</button>
              <button type="button" className={`runs-chip ${status === "issues" ? "active" : ""}`} onClick={() => setStatus("issues")}>Had issues {counts.issues}</button>
            </div>
            <select className="runs-sort" value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label="Sort exports">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="rows">Most rows</option>
              <option value="size">Largest file</option>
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
            <div className="runs-grid exports" onKeyDown={handleKeyDown}>
              <div className="runs-grid-head">
                <span />
                <span>Batch</span>
                <span className="runs-col-num">Rows</span>
                <span className="runs-col-num">Size</span>
                <span>Status</span>
                <span className="runs-col-time">When</span>
                <span className="runs-col-action" />
              </div>
              {filtered.map((r) => (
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
                  <span className="runs-col-num mono">{fmtBytes(r.csv_size_bytes)}</span>
                  <span className="runs-col-status">
                    {r.critical_count > 0 ? (
                      <span className="badge-pill" style={{ background: "rgba(220,38,38,0.12)", color: "var(--error)" }}>
                        {r.critical_count} blocking issue{r.critical_count === 1 ? "" : "s"}
                      </span>
                    ) : r.warning_count > 0 ? (
                      <span className="badge-pill warn">{r.warning_count} warning{r.warning_count === 1 ? "" : "s"}</span>
                    ) : (
                      <span className="badge-pill ok">Exported clean</span>
                    )}
                  </span>
                  <span className="runs-col-time">{fmtDate(r.created_at)}</span>
                  <span className="runs-col-action" onClick={(e) => e.stopPropagation()}>
                    <Link href="/tool" className="link-accent" style={{ fontSize: "0.82rem" }}>Re-run →</Link>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
