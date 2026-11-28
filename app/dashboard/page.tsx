"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { resolveLoad, type LoadState } from "@/lib/load-state";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, PLAN_LIMITS, type PlanId } from "@/lib/plans";
import { useStore } from "@/lib/StoreContext";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import Tooltip from "@/components/Tooltip";
import { IconArrowRight, IconPlus, IconList } from "@/components/Icons";

type UserRow = {
  email: string;
  plan: PlanId;
  listings_used_this_month: number;
  usage_reset_at: string;
  created_at: string;
  store_limit: number;
};

type Run = {
  id: string;
  keyword: string | null;
  supplier: string | null;
  rows: number;
  warning_count: number;
  critical_count: number;
  created_at: string;
};

function timeAgo(iso: string): string {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function runStatus(r: Run): { cls: string; label: string } {
  if (r.critical_count > 0) return { cls: "lj-badge-err", label: `${r.critical_count} blocking` };
  if (r.warning_count > 0) return { cls: "lj-badge-warn", label: `${r.warning_count} to review` };
  return { cls: "lj-badge-ok", label: "Ready" };
}

export default function DashboardPage() {
  const router = useRouter();
  const { currentStore, loading: storeLoading } = useStore();
  const [profileState, setProfileState] = useState<LoadState<UserRow>>({ status: "loading" });
  const [runsState, setRunsState] = useState<LoadState<Run[]>>({ status: "loading" });
  const [displayName, setDisplayName] = useState("");
  const user = profileState.status === "loaded" ? profileState.data : null;
  const loading = profileState.status === "loading";
  const runs = runsState.status === "loaded" ? runsState.data : runsState.status === "empty" ? [] : null;
  const profileError = profileState.status === "error" ? profileState.message : profileState.status === "unauthenticated" ? "Your session has expired. Please sign in again." : profileState.status === "empty" ? "Profile not found." : "";
  const runsError = runsState.status === "error" ? runsState.message : runsState.status === "unauthenticated" ? "Please sign in again." : "";
  const [profileRetry, setProfileRetry] = useState(0);
  const [runsRetry, setRunsRetry] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setProfileState({ status: "loading" });
      try {
        const { data: s, error: sessionError } = await supabaseBrowser.auth.getSession();
        if (!active) return;
        if (sessionError) { setProfileState({ status: "error", message: "Could not load your session." }); return; }
        if (!s.session) { setProfileState({ status: "unauthenticated" }); return; }
        setDisplayName((s.session.user.user_metadata?.display_name as string) ?? "");
        const { data, error } = await supabaseBrowser.from("users")
          .select("email, plan, listings_used_this_month, usage_reset_at, created_at, store_limit")
          .eq("id", s.session.user.id).maybeSingle();
        if (active) setProfileState(resolveLoad(true, error ? "Could not load your profile and usage." : null, data as UserRow | null, () => false));
      } catch { if (active) setProfileState({ status: "error", message: "Could not load your profile and usage." }); }
    }
    void load();
    return () => { active = false; };
  }, [profileRetry]);

  useEffect(() => {
    let active = true;
    async function loadRuns() {
      setRunsState({ status: "loading" });
      if (storeLoading) return;
      try {
        const { data: session, error: sessionError } = await supabaseBrowser.auth.getSession();
        if (!active) return;
        if (sessionError) { setRunsState({ status: "error", message: "Could not load your session." }); return; }
        if (!session.session) { setRunsState({ status: "unauthenticated" }); return; }
        if (!currentStore) { setRunsState({ status: "empty" }); return; }
        const { data, error } = await supabaseBrowser.from("generation_runs")
          .select("id, keyword, supplier, rows, warning_count, critical_count, created_at")
          .eq("store_id", currentStore.id).order("created_at", { ascending: false }).limit(8);
        if (active) setRunsState(resolveLoad(true, error ? "Could not load recent runs." : null, data as Run[] | null, (rows) => rows.length === 0));
      } catch { if (active) setRunsState({ status: "error", message: "Could not load recent runs." }); }
    }
    void loadRuns();
    return () => { active = false; };
  }, [currentStore?.id, storeLoading, runsRetry]);

  const needsAttention = runs?.find((r) => r.critical_count > 0);
  const plan: PlanId = user?.plan && user.plan in PLAN_LIMITS ? user.plan : "none";
  const limit = PLAN_LIMITS[plan] * (user?.store_limit ?? 1);
  const used = user?.listings_used_this_month ?? 0;
  const remaining = Math.max(0, limit - used);
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const meterState = pct >= 95 ? "crit" : pct >= 80 ? "warn" : "";
  // Billing cycles are ~monthly but not a fixed day count (28-31 days), so
  // walking usage_reset_at back a month can land on the wrong day near
  // month-end (e.g. reset on the 31st in a 30-day month). Clamp to a
  // 30-day cycle instead of relying on Date's own month-rollback math.
  const daysElapsed = user
    ? Math.max(1, Math.min(30, 30 - Math.ceil((new Date(user.usage_reset_at).getTime() - Date.now()) / 86400000)))
    : 1;
  const avgPerDay = used > 0 ? (used / daysElapsed).toFixed(1) : "0";
  const isNew = profileState.status === "loaded" && runsState.status === "empty" && used === 0;

  return (
    <AppShell
      title="Overview"
      actions={
        <Link href="/tool" className="lj-btn lj-btn-primary lj-btn-sm">
          <IconPlus /> New batch
        </Link>
      }
    >
      {profileError ? (
        <div className="lj-banner lj-banner-err" role="alert">{profileError} <button className="lj-btn lj-btn-outline" onClick={() => setProfileRetry((n) => n + 1)}>Retry profile</button></div>
      ) : isNew ? (
        <div className="lj-card lj-hero">
          <div>
            <h2>Welcome to ListJet{displayName ? `, ${displayName}` : ""}</h2>
            <p>
              Turn any supplier&apos;s eBay inventory into upload-ready listings.
              Your first batch takes about two minutes, start to finish.
            </p>
          </div>
          <div className="lj-hero-steps">
            <div className="lj-hero-step"><b>1</b> Point at a supplier — a seller username and a keyword</div>
            <div className="lj-hero-step"><b>2</b> ListJet prices every item and checks it for eBay compliance</div>
            <div className="lj-hero-step"><b>3</b> Download the CSV and upload it through eBay Seller Hub</div>
          </div>
          <p className="lj-caption">
            ListJet also checks every item against your own listing history, so you
            never generate the same item twice by accident. Every run is saved —
            find past batches under <b>Listings</b>, and re-download any file under{" "}
            <b>Exports</b>. Your monthly allowance resets automatically; see what&apos;s
            left any time in <b>Billing &amp; usage</b>.
          </p>
          <div className="lj-hero-actions">
            <Link href="/tool" className="lj-btn lj-btn-primary lj-btn-lg">
              Generate your first batch <IconArrowRight />
            </Link>
            <Link href="/docs" className="lj-link-quiet">Read the guide</Link>
          </div>
        </div>
      ) : (
        <>
          {needsAttention && (
            <div className="lj-banner lj-banner-warn">
              <span className="lj-banner-dot" />
              <div className="lj-banner-body">
                <strong>{needsAttention.keyword || "A recent batch"} needs a quick look.</strong>{" "}
                {needsAttention.critical_count} blocking issue{needsAttention.critical_count === 1 ? "" : "s"} would
                likely cause eBay to reject some rows.
              </div>
              <div className="lj-banner-actions">
                <Link href={`/listings/${needsAttention.id}`} className="lj-btn lj-btn-outline lj-btn-sm">Review</Link>
              </div>
            </div>
          )}

          {loading ? (
            <div className="lj-stat-band" aria-hidden>
              {[0, 1, 2, 3].map((i) => (
                <div className="lj-stat" key={i}>
                  <div className="lj-skel" style={{ height: 12, width: "55%" }} />
                  <div className="lj-skel" style={{ height: 24, width: "40%", marginTop: 6 }} />
                  <div className="lj-skel" style={{ height: 11, width: "50%", marginTop: 6 }} />
                </div>
              ))}
            </div>
          ) : (
            <div className="lj-stat-band">
              <Link href="/listings" className="lj-stat">
                <span className="lj-stat-label">
                  Listings this cycle
                  <Tooltip label="Listings this cycle">
                    Counts every listing row generated across all your runs this billing cycle.
                  </Tooltip>
                </span>
                <span className="lj-stat-value">{used.toLocaleString()}</span>
                <span className="lj-stat-sub">of {limit.toLocaleString()} included</span>
              </Link>
              <div className="lj-stat">
                <span className="lj-stat-label">Remaining</span>
                <span className="lj-stat-value">{remaining.toLocaleString()}</span>
                <span className="lj-stat-sub">
                  resets {user ? new Date(user.usage_reset_at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "—"}
                </span>
              </div>
              <div className="lj-stat">
                <span className="lj-stat-label">Avg. per day</span>
                <span className="lj-stat-value">{avgPerDay}</span>
                <span className="lj-stat-sub">this billing cycle</span>
              </div>
              <Link href="/billing" className="lj-stat">
                <span className="lj-stat-label">Plan</span>
                <span className="lj-stat-value" style={{ fontFamily: "inherit", letterSpacing: "-0.015em" }}>
                  {PLAN_INFO[plan].name}
                </span>
                <span className="lj-stat-sub">
                  {plan === "none" ? "Upgrade any time" : `$${PLAN_INFO[plan].price}/mo`}
                </span>
              </Link>
            </div>
          )}

          {!loading && (
            <div style={{ marginTop: "var(--lj-s2)", padding: "0 var(--lj-s1)" }}>
              <div className="lj-meter">
                <span className={meterState} style={{ width: `${pct}%` }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: "var(--lj-s1)" }}>
                <span className="lj-caption">
                  {pct}% of monthly quota used
                  {plan === "none" && (
                    <>
                      {" "}· <Link href="/billing" className="lj-link-quiet">upgrade</Link> for up to 3,000/month
                    </>
                  )}
                </span>
              </div>
            </div>
          )}

          <div style={{ marginTop: "var(--lj-s7)" }}>
            <div className="lj-toolbar">
              <h2 className="lj-h2">Recent runs</h2>
              <span className="lj-toolbar-spacer" />
              {runs && runs.length > 0 && (
                <Link href="/listings" className="lj-link-quiet" style={{ fontSize: "var(--lj-fs-sm)" }}>
                  View all
                </Link>
              )}
            </div>

            {runsError ? (
              <div className="lj-banner lj-banner-err" role="alert">{runsError} <button className="lj-btn lj-btn-outline" onClick={() => setRunsRetry((n) => n + 1)}>Retry recent runs</button></div>
            ) : runs === null ? (
              <div className="lj-table-wrap" style={{ padding: "var(--lj-s4)" }}>
                {[0, 1, 2].map((i) => (
                  <div className="lj-skel" key={i} style={{ height: 16, margin: "var(--lj-s3) 0" }} />
                ))}
              </div>
            ) : runs.length === 0 ? (
              <EmptyState
                icon={<IconList />}
                title="No runs yet"
                description="Generate your first batch and every run will be tracked here."
                actionLabel="Generate listings"
                actionHref="/tool"
              />
            ) : (
              <div className="lj-table-wrap">
                <div className="lj-table-scroll">
                  <table className="lj-table">
                    <thead>
                      <tr>
                        <th>Batch</th>
                        <th className="num">Rows</th>
                        <th>Status</th>
                        <th style={{ textAlign: "right" }}>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runs.map((r) => {
                        const st = runStatus(r);
                        const openRun = () => router.push(`/listings/${r.id}`);
                        return (
                          <tr
                            key={r.id}
                            tabIndex={0}
                            onClick={openRun}
                            onKeyDown={(e) => { if (e.key === "Enter") openRun(); }}
                          >
                            <td>
                              <div className="lj-cell-main">{r.keyword || "Untitled batch"}</div>
                              <div className="lj-cell-sub">{r.supplier || "—"}</div>
                            </td>
                            <td className="num">{r.rows}</td>
                            <td><span className={`lj-badge ${st.cls}`}>{st.label}</span></td>
                            <td className="lj-cell-time" style={{ textAlign: "right" }}>{timeAgo(r.created_at)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </AppShell>
  );
}
