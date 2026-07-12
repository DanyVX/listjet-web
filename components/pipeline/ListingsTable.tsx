"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { ListingSummary } from "@/lib/useGenerationStream";
import { IconSearch, IconChevronDown } from "@/components/Icons";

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
}: {
  listings: ListingSummary[];
  focusedRow: number | null;
}) {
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
    <div className="listings-table-wrap card card-bordered">
      <div className="lt-toolbar">
        <p className="side-h" style={{ margin: 0 }}>
          Listings in this batch <span className="lt-count mono">{filtered.length}</span>
        </p>
        <label className="lt-search">
          <IconSearch />
          <input
            type="text"
            placeholder="Filter by title, SKU, category…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Filter listings"
          />
        </label>
      </div>

      {selected.size > 0 && (
        <div className="lt-bulk-bar">
          <span className="lt-bulk-count">{selected.size} selected</span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copySelected("sku")}>
            {copied === "sku" ? "Copied SKUs ✓" : "Copy SKUs"}
          </button>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copySelected("title")}>
            {copied === "title" ? "Copied titles ✓" : "Copy titles"}
          </button>
          <button type="button" className="lt-bulk-clear" onClick={clearSelection}>
            Clear
          </button>
        </div>
      )}

      <div className="listings-table-scroll" onKeyDown={handleKeyDown}>
        <table className="listings-table">
          <thead>
            <tr>
              <th className="lt-th-check">
                <input
                  type="checkbox"
                  aria-label="Select all rows"
                  checked={selected.size > 0 && selected.size === filtered.length}
                  ref={(el) => {
                    if (el) el.indeterminate = selected.size > 0 && selected.size < filtered.length;
                  }}
                  onChange={toggleAll}
                />
              </th>
              {COLUMNS.map((col) => (
                <th key={col.key} className={col.align === "right" ? "lt-th-right" : undefined}>
                  <button type="button" className="lt-th-sort" onClick={() => toggleSort(col.key)}>
                    {col.label}
                    {sortKey === col.key && (
                      <span className={`lt-sort-ico ${sortDir === "desc" ? "lt-sort-desc" : ""}`}>
                        <IconChevronDown />
                      </span>
                    )}
                  </button>
                </th>
              ))}
              <th>SKU</th>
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
                  focusedRow === l.row ? "listing-row-focused" : "",
                  selected.has(l.row) ? "lt-row-selected" : "",
                  activeRow === l.row ? "lt-row-active" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <td className="lt-th-check" onClick={(e) => e.stopPropagation()}>
                  <input
                    type="checkbox"
                    aria-label={`Select row ${l.row}`}
                    checked={selected.has(l.row)}
                    onChange={() => toggleRow(l.row)}
                  />
                </td>
                <td className="mono">{l.row}</td>
                <td className="listing-title-cell">
                  {l.image && <img src={l.image} alt="" className="listing-thumb" />}
                  {l.title}
                </td>
                <td className="lt-th-right">
                  <span className="mono">${l.price.toFixed(2)}</span>
                  {l.price_source === "manual" && (
                    <span className="manual-price-badge" title="Price locked manually">🔒 manual</span>
                  )}
                </td>
                <td className="mono">{l.category}</td>
                <td className="mono">{l.sku}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={COLUMNS.length + 2} className="lt-no-results">
                  No listings match &ldquo;{query}&rdquo;.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
