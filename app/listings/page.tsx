"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { IconList } from "@/components/Icons";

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

export default function ListingsPage() {
  const [runs, setRuns] = useState<Run[] | null>(null);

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

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Listings</h1>
        <p className="page-sub">Every batch you generate shows up here — with pricing, warnings, and readiness at a glance.</p>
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
        <div className="row-list">
          {runs.map((r) => {
            const status = r.critical_count > 0 ? "err" : r.warning_count > 0 ? "warn" : "ok";
            return (
              <div className="row" key={r.id}>
                <div>
                  <div style={{ fontWeight: 600 }}>{r.keyword || "Untitled batch"}</div>
                  <div style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "0.15rem" }}>
                    {r.supplier ? `${r.supplier} · ` : ""}{r.rows} listing{r.rows === 1 ? "" : "s"}
                    {r.total_value ? ` · $${r.total_value.toLocaleString()}` : ""}
                  </div>
                </div>
                <div className="row-right">
                  {status === "ok" && <span className="badge-pill ok">Ready</span>}
                  {status === "warn" && <span className="badge-pill warn">{r.warning_count} to review</span>}
                  {status === "err" && <span className="badge-pill" style={{ background: "rgba(178,59,59,0.12)", color: "var(--error)" }}>{r.critical_count} blocking</span>}
                  <span style={{ color: "var(--text-secondary)", fontSize: "0.8rem" }}>{timeAgo(r.created_at)}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
