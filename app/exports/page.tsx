"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { useStore } from "@/lib/StoreContext";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { IconDownload, IconSearch, IconPlus } from "@/components/Icons";

type Run = {
  id: string;
  keyword: string | null;
  supplier: string | null;
  rows: number;
  warning_count: number;
  critical_count: number;
  csv_size_bytes: number | null;
  created_at: string;
  ebay_csv_path: string | null;
};

type StatusFilter = "all" | "clean" | "issues";
type SortMode = "newest" | "oldest" | "rows" | "size";

const PAGE_SIZE = 50;

function fmtBytes(bytes: number | null): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function ExportsPage() {
  const { currentStore } = useStore();
  const [runs, setRuns] = useState<Run[] | null>(null);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<StatusFilter>("all");
  const [sort, setSort] = useState<SortMode>("newest");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    async function load() {
      if (!currentStore) { setRuns([]); setTotal(0); return; }
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) { setRuns([]); return; }
      const offset = page * PAGE_SIZE;
      const { data, count } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, csv_size_bytes, created_at, ebay_csv_path", { count: "exact" })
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

  async function downloadCsv(run: Run) {
    if (!run.ebay_csv_path) return;
    setDownloadingId(run.id);
    try {
      const { data, error } = await supabaseBrowser.storage
        .from("run-exports")
        .createSignedUrl(run.ebay_csv_path, 60);
      if (error || !data?.signedUrl) return;
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloadingId(null);
    }
  }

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
    runs?.forEach((r) => { if (r.critical_count > 0) base.issues++; else base.clean++; });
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
    { key: "clean", label: "Clean", count: counts.clean },
    { key: "issues", label: "Had issues", count: counts.issues },
  ];

  return (
    <AppShell title="Exports">
      <p className="lj-page-intro">
        Every CSV you&apos;ve generated, with a download link for each one — come
        back here any time to re-download a file. Need to fix something flagged in a
        batch first? That&apos;s on the <Link href="/listings">Listings</Link> page.
      </p>

      {runs === null ? (
        <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
          {[0, 1, 2].map((i) => (
            <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
          ))}
        </div>
      ) : runs.length === 0 ? (
        <EmptyState
          icon={<IconDownload />}
          title="No exports yet"
          description="Exports will appear here after your first listing run."
          actionLabel="Start a run"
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
                aria-label="Search exports"
              />
            </label>
            <div className="lj-seg" role="tablist" aria-label="Filter by status">
              {FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  role="tab"
                  aria-selected={status === f.key}
                  className={`lj-seg-btn ${status === f.key ? "active" : ""}`}
                  onClick={() => setStatus(f.key)}
                >
                  {f.label} <span className="lj-seg-count">{f.count}</span>
                </button>
              ))}
            </div>
            <span className="lj-toolbar-spacer" />
            <span className="lj-select-wrap">
              <select className="lj-select" style={{ width: "auto", height: 28, fontSize: "var(--lj-fs-sm)" }} value={sort} onChange={(e) => setSort(e.target.value as SortMode)} aria-label="Sort exports">
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="rows">Most rows</option>
                <option value="size">Largest file</option>
              </select>
            </span>
          </div>

          {selected.size > 0 && (
            <div className="lj-bulkbar">
              <strong>{selected.size} selected</strong>
              <button type="button" className="lj-btn lj-btn-outline lj-btn-sm" onClick={copyKeywords}>
                {copied ? "Copied ✓" : "Copy keywords"}
              </button>
              <span className="lj-toolbar-spacer" />
              <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={clearSelection}>Clear</button>
            </div>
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
                      <th className="num">Size</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>When</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((r) => (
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
                        <td className="num">{fmtBytes(r.csv_size_bytes)}</td>
                        <td>
                          {r.critical_count > 0 ? (
                            <span className="lj-badge lj-badge-err">{r.critical_count} blocking</span>
                          ) : r.warning_count > 0 ? (
                            <span className="lj-badge lj-badge-warn">{r.warning_count} warning{r.warning_count === 1 ? "" : "s"}</span>
                          ) : (
                            <span className="lj-badge lj-badge-ok">Clean</span>
                          )}
                        </td>
                        <td className="lj-cell-time" style={{ textAlign: "right" }}>{fmtDate(r.created_at)}</td>
                        <td style={{ textAlign: "right", whiteSpace: "nowrap" }} onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            className="lj-btn lj-btn-outline lj-btn-sm"
                            style={{ marginRight: "var(--lj-s2)" }}
                            disabled={!r.ebay_csv_path || downloadingId === r.id}
                            title={r.ebay_csv_path ? "Download the eBay CSV for this batch" : "No stored CSV for this batch — re-run it to generate a fresh, downloadable file"}
                            onClick={() => downloadCsv(r)}
                          >
                            <IconDownload /> {downloadingId === r.id ? "…" : "Download"}
                          </button>
                          <Link href={`/listings/${r.id}`} className="lj-link-quiet" style={{ fontSize: "var(--lj-fs-sm)" }}>View →</Link>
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
                : "No exports"}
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
