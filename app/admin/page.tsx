"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { supabaseBrowser } from "@/lib/supabase-browser";

/**
 * Internal dashboard — the numbers you'd otherwise open the Supabase SQL
 * editor for. Access is enforced server-side by /api/admin/overview
 * against ADMIN_EMAILS; this page has no gate of its own beyond rendering
 * whatever the API is willing to return. That's deliberate — a
 * client-side check would be theatre, and duplicating the list into the
 * bundle would leak it.
 *
 * A non-admin gets a 404 from the API and sees "Not found" here.
 */

type Overview = {
  generatedAt: string;
  users: { total: number; new24h: number; new7d: number; byPlan: Record<string, number> };
  revenue: { payingCustomers: number; pastDue: number };
  stores: { total: number; byMarketplace: Record<string, number> };
  listings: { total: number; last24h: number; last7d: number; runs: number };
  queue: { byStatus: Record<string, number>; stuck: number };
  recentSignups: { email: string; plan: string; created_at: string }[];
};

export default function AdminPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    setError("");
    try {
      const { data: s } = await supabaseBrowser.auth.getSession();
      const res = await fetch("/api/admin/overview", {
        headers: { Authorization: `Bearer ${s.session?.access_token ?? ""}` },
        cache: "no-store",
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Couldn't load the overview.");
      setData(body);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load the overview.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <AppShell
      title="Admin"
      actions={
        <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={load} disabled={loading}>
          {loading ? "Refreshing…" : "Refresh"}
        </button>
      }
    >
      <div className="lj-settings">
        {error && (
          <div className="lj-card">
            <div className="lj-card-section">
              <p className="lj-caption">{error}</p>
            </div>
          </div>
        )}

        {data && (
          <>
            {/* Queue health goes first, above the vanity metrics: a stuck
                queue is the only number here that needs acting on today. */}
            {data.queue.stuck > 0 && (
              <div className="lj-card">
                <div className="lj-card-section">
                  <p className="lj-caption" style={{ color: "var(--lj-err)" }}>
                    {data.queue.stuck} job{data.queue.stuck === 1 ? "" : "s"} queued for over 5 minutes — the
                    worker may not be draining. Check /api/status.
                  </p>
                </div>
              </div>
            )}

            <div className="lj-stat-band">
              <div className="lj-stat">
                <span className="lj-stat-label">Signups</span>
                <span className="lj-stat-value">{data.users.total}</span>
                <span className="lj-caption">+{data.users.new24h} today · +{data.users.new7d} this week</span>
              </div>
              <div className="lj-stat">
                <span className="lj-stat-label">Paying</span>
                <span className="lj-stat-value">{data.revenue.payingCustomers}</span>
                <span className="lj-caption">
                  {data.revenue.pastDue > 0 ? `${data.revenue.pastDue} past due` : "none past due"}
                </span>
              </div>
              <div className="lj-stat">
                <span className="lj-stat-label">Listings generated</span>
                <span className="lj-stat-value">{data.listings.total.toLocaleString()}</span>
                <span className="lj-caption">
                  {data.listings.last24h.toLocaleString()} today · {data.listings.runs} runs
                </span>
              </div>
              <div className="lj-stat">
                <span className="lj-stat-label">Stores</span>
                <span className="lj-stat-value">{data.stores.total}</span>
                <span className="lj-caption">
                  {Object.entries(data.stores.byMarketplace)
                    .map(([m, n]) => `${m.replace("EBAY_", "")} ${n}`)
                    .join(" · ") || "none"}
                </span>
              </div>
            </div>

            <div className="lj-card">
              <div className="lj-card-head">
                <h2 className="lj-h2">Plans</h2>
              </div>
              <div className="lj-card-section">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--lj-s2)" }}>
                  {Object.entries(data.users.byPlan).map(([plan, n]) => (
                    <span key={plan} className="lj-badge lj-badge-neutral plain">
                      {plan}: {n}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="lj-card">
              <div className="lj-card-head">
                <h2 className="lj-h2">Job queue</h2>
              </div>
              <div className="lj-card-section">
                <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--lj-s2)" }}>
                  {Object.keys(data.queue.byStatus).length === 0 ? (
                    <p className="lj-caption">No jobs yet.</p>
                  ) : (
                    Object.entries(data.queue.byStatus).map(([status, n]) => (
                      <span key={status} className="lj-badge lj-badge-neutral plain">
                        {status}: {n}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            <div className="lj-card">
              <div className="lj-card-head">
                <h2 className="lj-h2">Recent signups</h2>
              </div>
              <div className="lj-card-section">
                {data.recentSignups.length === 0 ? (
                  <p className="lj-caption">Nobody yet.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s2)" }}>
                    {data.recentSignups.map((u) => (
                      <div key={u.email} className="lj-setting-row">
                        <span style={{ fontFamily: "var(--font-jetbrains-mono), monospace", fontSize: "var(--lj-fs-sm)" }}>
                          {u.email}
                        </span>
                        <span className="lj-caption">
                          {u.plan} · {new Date(u.created_at).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <p className="lj-caption">
              Generated {new Date(data.generatedAt).toLocaleString()}
            </p>
          </>
        )}
      </div>
    </AppShell>
  );
}
