"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { IconDownload } from "@/components/Icons";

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

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Exports</h1>
        <p className="page-sub">A record of every CSV you&apos;ve generated. Files download at generation time — re-run a batch here to produce a fresh CSV.</p>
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
        <div className="row-list">
          {runs.map((r) => (
            <div className="row" key={r.id}>
              <div>
                <div style={{ fontWeight: 600 }}>{r.keyword || "Untitled batch"}</div>
                <div style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "0.15rem" }}>
                  {r.rows} listing{r.rows === 1 ? "" : "s"} · {fmtBytes(r.csv_size_bytes)} · {fmtDate(r.created_at)}
                </div>
              </div>
              <div className="row-right">
                {r.critical_count > 0 ? (
                  <span className="badge-pill" style={{ background: "rgba(178,59,59,0.12)", color: "var(--error)" }}>Had {r.critical_count} blocking issue{r.critical_count === 1 ? "" : "s"}</span>
                ) : (
                  <span className="badge-pill ok">Exported clean</span>
                )}
                <Link href="/tool" className="link-accent" style={{ fontSize: "0.85rem" }}>Re-run →</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}
