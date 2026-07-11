"use client";

import { useEffect, useRef } from "react";
import type { ListingSummary } from "@/lib/useGenerationStream";

export default function ListingsTable({
  listings,
  focusedRow,
}: {
  listings: ListingSummary[];
  focusedRow: number | null;
}) {
  const refs = useRef<Record<number, HTMLTableRowElement | null>>({});

  useEffect(() => {
    if (focusedRow == null) return;
    const el = refs.current[focusedRow];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [focusedRow]);

  if (listings.length === 0) return null;

  return (
    <div className="listings-table-wrap card card-bordered">
      <p className="side-h">Listings in this batch</p>
      <div className="listings-table-scroll">
        <table className="listings-table">
          <thead>
            <tr>
              <th>#</th>
              <th>Title</th>
              <th>SKU</th>
              <th>Price</th>
              <th>Category</th>
            </tr>
          </thead>
          <tbody>
            {listings.map((l) => (
              <tr
                key={l.row}
                id={`listing-row-${l.row}`}
                ref={(el) => {
                  refs.current[l.row] = el;
                }}
                className={focusedRow === l.row ? "listing-row-focused" : ""}
              >
                <td>{l.row}</td>
                <td className="listing-title-cell">
                  {l.image && <img src={l.image} alt="" className="listing-thumb" />}
                  {l.title}
                </td>
                <td className="mono">{l.sku}</td>
                <td>
                  ${l.price.toFixed(2)}
                  {l.price_source === "manual" && <span className="manual-price-badge">manual</span>}
                </td>
                <td className="mono">{l.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
