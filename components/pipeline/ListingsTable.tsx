"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ListingSummary } from "@/lib/useGenerationStream";
import ListingPreview from "@/components/pipeline/ListingPreview";
import { IconSearch, IconChevronDown, IconLock } from "@/components/Icons";

type SortKey = "row" | "title" | "price" | "category";
type SortDir = "asc" | "desc";

const COLUMNS: { key: SortKey; label: string; align?: "right" }[] = [
  { key: "row", label: "#" },
  { key: "title", label: "Title" },
  { key: "price", label: "Price", align: "right" },
  { key: "category", label: "Category" },
];

export default function ListingsTable({
  listings,
  focusedRow,
  location,
  quantity,
}: {
  listings: ListingSummary[];
  focusedRow: number | null;
  location?: string;
  quantity?: number;
}) {
  const [previewRow, setPreviewRow] = useState<number | null>(null);
  const refs = useRef<Record<number, HTMLTableRowElement | null>>({});
  const [query, setQuery] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("row");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [activeRow, setActiveRow] = useState<number | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (focusedRow == null) return;
    const el = refs.current[focusedRow];
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    setActiveRow(focusedRow);
  }, [focusedRow]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let rows = listings;
    if (q) {
      rows = rows.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.sku.toLowerCase().includes(q) ||
          l.category.toLowerCase().includes(q)
      );
    }
    const dir = sortDir === "asc" ? 1 : -1;
    return [...rows].sort((a, b) => {
      switch (sortKey) {
        case "title":
          return a.title.localeCompare(b.title) * dir;
        case "price":
          return (a.price - b.price) * dir;
        case "category":
          return a.category.localeCompare(b.category) * dir;
        default:
          return (a.row - b.row) * dir;
      }
    });
  }, [listings, query, sortKey, sortDir]);

  if (listings.length === 0) return null;

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  function toggleRow(row: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(row)) next.delete(row);
      else next.add(row);
      return next;
    });
  }

  function toggleAll() {
    setSelected((prev) =>
      prev.size === filtered.length ? new Set() : new Set(filtered.map((l) => l.row))
    );
  }

  function clearSelection() {
    setSelected(new Set());
  }

  async function copySelected(field: "sku" | "title") {
    const rows = filtered.filter((l) => selected.has(l.row));
    const text = rows.map((l) => l[field]).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      setTimeout(() => setCopied(null), 1600);
    } catch {
      // Clipboard API unavailable — non-critical, fail silently.
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (filtered.length === 0) return;
    const idx = activeRow == null ? -1 : filtered.findIndex((l) => l.row === activeRow);
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = filtered[Math.min(filtered.length - 1, idx + 1)];
      setActiveRow(next.row);
      refs.current[next.row]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const next = filtered[Math.max(0, idx - 1)];
      setActiveRow(next.row);
      refs.current[next.row]?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && activeRow != null) {
      e.preventDefault();
      toggleRow(activeRow);
    } else if (e.key === "Escape") {
      clearSelection();
    }
  }

  return (
    <div style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-toolbar">
        <h2 className="lj-h2">
          Listings in this batch{" "}
          <span className="lj-caption lj-mono">{filtered.length}</span>
        </h2>
        <span className="lj-toolbar-spacer" />
        <label style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
          <span style={{ position: "absolute", left: 8, display: "grid", placeItems: "center", color: "var(--lj-faint)" }}>
            <IconSearch />
          </span>
          <input
            type="text"
            className="lj-input"
            style={{ width: 240, paddingLeft: 30 }}
            placeholder="Filter by title, SKU, category…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter listings"
          />
        </label>
      </div>

      {selected.size > 0 && (
        <div className="lj-bulkbar">
          <strong>{selected.size} selected</strong>
          <button type="button" className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => copySelected("sku")}>
            {copied === "sku" ? "Copied ✓" : "Copy SKUs"}
          </button>
          <button type="button" className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => copySelected("title")}>
            {copied === "title" ? "Copied ✓" : "Copy titles"}
          </button>
          <span className="lj-toolbar-spacer" />
          <button type="button" className="lj-btn lj-btn-ghost lj-btn-sm" onClick={clearSelection}>
            Clear
          </button>
        </div>
      )}

      <div className="lj-table-wrap">
        <div className="lj-table-scroll" onKeyDown={handleKeyDown}>
          <table className="lj-table">
            <thead>
              <tr>
                <th className="lj-cell-check">
                  <input
                    type="checkbox"
                    className="lj-check"
                    aria-label="Select all rows"
                    checked={selected.size > 0 && selected.size === filtered.length}
                    ref={(el) => {
                      if (el) el.indeterminate = selected.size > 0 && selected.size < filtered.length;
                    }}
                    onChange={toggleAll}
                  />
                </th>
                {COLUMNS.map((col) => (
                  <th key={col.key} className={col.align === "right" ? "num" : undefined}>
                    <button type="button" className="lj-th-sort" onClick={() => toggleSort(col.key)}>
                      {col.label}
                      {sortKey === col.key && (
                        <span className={sortDir === "desc" ? "desc" : ""} style={{ display: "inline-flex" }}>
                          <IconChevronDown />
                        </span>
                      )}
                    </button>
                  </th>
                ))}
                <th>SKU</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr
                  key={l.row}
                  id={`listing-row-${l.row}`}
                  ref={(el) => {
                    refs.current[l.row] = el;
                  }}
                  tabIndex={0}
                  onFocus={() => setActiveRow(l.row)}
                  onClick={() => toggleRow(l.row)}
                  className={[
                    focusedRow === l.row ? "lj-row-flash" : "",
                    selected.has(l.row) ? "is-selected" : "",
                    activeRow === l.row ? "is-active" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <td className="lj-cell-check" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      className="lj-check"
                      aria-label={`Select row ${l.row}`}
                      checked={selected.has(l.row)}
                      onChange={() => toggleRow(l.row)}
                    />
                  </td>
                  <td className="num" style={{ color: "var(--lj-faint)" }}>{l.row}</td>
                  <td>
                    <span style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)" }}>
                      {l.image && <img src={l.image} alt="" className="lj-thumb" />}
                      <span className="lj-cell-main">{l.title}</span>
                    </span>
                  </td>
                  <td className="num">
                    ${l.price.toFixed(2)}
                    {l.price_source === "manual" && (
                      <span className="lj-badge lj-badge-gold plain" title="Price set manually" style={{ marginLeft: 6 }}>
                        <IconLock /> manual
                      </span>
                    )}
                  </td>
                  <td className="lj-cell-sub">{l.category}</td>
                  <td className="lj-cell-sub lj-mono">{l.sku}</td>
                  <td onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      className="lj-btn lj-btn-ghost lj-btn-sm"
                      onClick={() => setPreviewRow(l.row)}
                    >
                      Preview
                    </button>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={COLUMNS.length + 3} style={{ textAlign: "center", color: "var(--lj-muted)", padding: "var(--lj-s6)" }}>
                    No listings match &ldquo;{query}&rdquo;.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {previewRow != null && (() => {
        const l = listings.find((x) => x.row === previewRow);
        return l ? (
          <ListingPreview
            listing={l}
            location={location}
            quantity={quantity}
            onClose={() => setPreviewRow(null)}
          />
        ) : null;
      })()}
    </div>
  );
}
