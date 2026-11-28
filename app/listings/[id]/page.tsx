"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { formatStoreCurrency } from "@/lib/currency";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { IconList, IconDownload } from "@/components/Icons";

type Run = {
  id: string;
  keyword: string | null;
  supplier: string | null;
  rows: number;
  warning_count: number;
  critical_count: number;
  total_value: number | null;
  created_at: string;
  ebay_csv_path: string | null;
  // Embedded via the store_id FK — a to-one relation, so Supabase returns
  // an object here (not an array). This run may belong to a store other
  // than the one currently selected in the store switcher, which is fine:
  // a direct link shouldn't 404 just because the switcher points elsewhere,
  // it just needs to be clear which store's data this is.
  stores: { name: string; currency: string } | null;
};

type RunItem = {
  id: string;
  row_index: number;
  item_id: string | null;
  sku: string | null;
  title: string | null;
  price: number | null;
  source_price: number | null;
  category_name: string | null;
  image: string | null;
};

function statusOf(r: Run): "ok" | "warn" | "err" {
  return r.critical_count > 0 ? "err" : r.warning_count > 0 ? "warn" : "ok";
}

export default function RunDetailPage() {
  const params = useParams<{ id: string }>();
  const [run, setRun] = useState<Run | null | undefined>(undefined);
  const [items, setItems] = useState<RunItem[] | null>(null);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    async function load() {
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) { setRun(null); return; }
      const { data: runRow } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, total_value, created_at, ebay_csv_path, stores(name,currency)")
        .eq("id", params.id)
        .single();
      // supabase-js infers embedded relations as arrays (it can't see FK
      // cardinality without generated DB types) even though store_id is a
      // to-one FK and PostgREST returns a single object at runtime — cast
      // through unknown to bridge the mismatched inferred type.
      setRun((runRow as unknown as Run) ?? null);
      if (runRow) {
        const { data: itemRows } = await supabaseBrowser
          .from("generation_run_items")
          .select("id, row_index, item_id, sku, title, price, source_price, category_name, image")
          .eq("run_id", params.id)
          .order("row_index", { ascending: true });
        setItems((itemRows as RunItem[]) ?? []);
      } else {
        setItems([]);
      }
    }
    load();
  }, [params.id]);

  const title = run === undefined ? "Loading…" : run?.keyword || "Untitled batch";

  async function downloadCsv() {
    if (!run?.ebay_csv_path) return;
    setDownloading(true);
    try {
      const { data, error } = await supabaseBrowser.storage
        .from("run-exports")
        .createSignedUrl(run.ebay_csv_path, 60);
      if (error || !data?.signedUrl) return;
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <AppShell
      title={title}
      actions={
        <div style={{ display: "flex", alignItems: "center", gap: "var(--lj-s3)" }}>
          {run && (
            <button
              type="button"
              className="lj-btn lj-btn-outline lj-btn-sm"
              disabled={!run.ebay_csv_path || downloading}
              title={run.ebay_csv_path ? "Download the eBay CSV for this batch" : "No stored CSV for this batch — re-run it to generate a fresh, downloadable file"}
              onClick={downloadCsv}
            >
              <IconDownload /> {downloading ? "…" : "Download CSV"}
            </button>
          )}
          <Link href="/listings" className="lj-link-quiet" style={{ fontSize: "var(--lj-fs-sm)" }}>← Back to listings</Link>
        </div>
      }
    >
      {run === undefined ? (
        <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
          {[0, 1, 2].map((i) => (
            <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
          ))}
        </div>
      ) : run === null ? (
        <EmptyState
          icon={<IconList />}
          title="Run not found"
          description="This batch doesn't exist, or belongs to another account."
          actionLabel="Back to listings"
          actionHref="/listings"
        />
      ) : (
        <>
          <div className="lj-stat-band" style={{ marginBottom: "var(--lj-s5)" }}>
            <div className="lj-stat">
              <span className="lj-stat-label">Store</span>
              <span className="lj-stat-value" style={{ fontFamily: "inherit", fontSize: "var(--lj-fs-lg)" }}>{run.stores?.name || "—"}</span>
            </div>
            <div className="lj-stat">
              <span className="lj-stat-label">Supplier</span>
              <span className="lj-stat-value" style={{ fontFamily: "inherit", fontSize: "var(--lj-fs-lg)" }}>{run.supplier || "—"}</span>
            </div>
            <div className="lj-stat">
              <span className="lj-stat-label">Rows</span>
              <span className="lj-stat-value">{run.rows}</span>
            </div>
            <div className="lj-stat">
              <span className="lj-stat-label">Value</span>
              <span className="lj-stat-value">{run.total_value ? formatStoreCurrency(run.total_value, run.stores?.currency ?? "USD") : "—"}</span>
            </div>
            <div className="lj-stat">
              <span className="lj-stat-label">Status</span>
              <span className="lj-stat-value" style={{ fontFamily: "inherit", fontSize: "var(--lj-fs-lg)" }}>
                {statusOf(run) === "ok" && <span className="lj-badge lj-badge-ok">Ready</span>}
                {statusOf(run) === "warn" && <span className="lj-badge lj-badge-warn">{run.warning_count} to review</span>}
                {statusOf(run) === "err" && <span className="lj-badge lj-badge-err">{run.critical_count} blocking</span>}
              </span>
            </div>
          </div>

          {items === null ? (
            <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
              {[0, 1, 2].map((i) => (
                <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<IconList />}
              title="No row-level detail for this run"
              description="This batch was generated before per-listing detail was tracked, so only the summary above is available."
            />
          ) : (
            <div className="lj-table-wrap">
              <div className="lj-table-scroll">
                <table className="lj-table">
                  <thead>
                    <tr>
                      <th>Listing</th>
                      <th>Category</th>
                      <th className="num">Price</th>
                      <th className="num">Source price</th>
                      <th style={{ textAlign: "right" }}>Source item</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((it) => (
                      <tr key={it.id}>
                        <td>
                          <div className="lj-cell-main">{it.title || "Untitled"}</div>
                          <div className="lj-cell-sub">{it.sku || "—"}</div>
                        </td>
                        <td>{it.category_name || "—"}</td>
                        <td className="num">{it.price != null ? formatStoreCurrency(it.price, run.stores?.currency ?? "USD") : "—"}</td>
                        <td className="num">{it.source_price != null ? formatStoreCurrency(it.source_price, run.stores?.currency ?? "USD") : "—"}</td>
                        <td style={{ textAlign: "right" }}>
                          {it.item_id ? (
                            <a
                              href={`https://www.ebay.com/itm/${it.item_id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="lj-link-quiet"
                              style={{ fontSize: "var(--lj-fs-sm)" }}
                            >
                              {it.item_id}
                            </a>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}
