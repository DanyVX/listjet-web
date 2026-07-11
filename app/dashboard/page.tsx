"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, PLAN_LIMITS, type PlanId } from "@/lib/plans";
import AppShell from "@/components/AppShell";
import CountUp from "@/components/CountUp";
import UsageBar from "@/components/UsageBar";
import { IconTag, IconUpload, IconFile, IconList, IconDownload } from "@/components/Icons";

type UserRow = {
  email: string;
  plan: PlanId;
  listings_used_this_month: number;
  usage_reset_at: string;
  created_at: string;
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

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  if (h < 22) return "Good evening";
  return "Working late tonight?";
}

export default function DashboardPage() {
  const [user, setUser] = useState<UserRow | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(true);
  const [showWelcome, setShowWelcome] = useState(false);
  const [runs, setRuns] = useState<Run[] | null>(null);

  useEffect(() => {
    async function load() {
      const { data: s } = await supabaseBrowser.auth.getSession();
      if (!s.session) return;
      setDisplayName((s.session.user.user_metadata?.display_name as string) ?? "");
      const { data } = await supabaseBrowser
        .from("users")
        .select("email, plan, listings_used_this_month, usage_reset_at, created_at")
        .eq("id", s.session.user.id)
        .single();
      if (data) setUser(data as UserRow);
      setLoading(false);
      try {
        if (!localStorage.getItem("lj_welcomed")) setShowWelcome(true);
      } catch {}
      const { data: runData } = await supabaseBrowser
        .from("generation_runs")
        .select("id, keyword, supplier, rows, warning_count, critical_count, created_at")
        .order("created_at", { ascending: false })
        .limit(5);
      setRuns((runData as Run[]) ?? []);
    }
    load();
  }, []);

  const needsAttention = runs?.find((r) => r.critical_count > 0);

  function dismissWelcome() {
    setShowWelcome(false);
    try { localStorage.setItem("lj_welcomed", "1"); } catch {}
  }

  const name = displayName || (user?.email ? user.email.split("@")[0] : "");
  const plan: PlanId = user?.plan && user.plan in PLAN_LIMITS ? user.plan : "none";
  const limit = PLAN_LIMITS[plan];
  const used = user?.listings_used_this_month ?? 0;
  const remaining = Math.max(0, limit - used);
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const planName = PLAN_INFO[plan].name;
  const daysElapsed = user
    ? (() => {
        const cycleStart = new Date(user.usage_reset_at);
        cycleStart.setMonth(cycleStart.getMonth() - 1);
        return Math.max(1, Math.ceil((Date.now() - cycleStart.getTime()) / 86400000));
      })()
    : 1;
  const avgPerDay = used > 0 ? (used / daysElapsed).toFixed(1) : "0";

  return (
    <AppShell>
      {showWelcome && (
        <div className="welcome">
          <button className="welcome-x" onClick={dismissWelcome} aria-label="Dismiss">✕</button>
          <h3>Welcome to ListJet 👋</h3>
          <p>Let&apos;s get your first batch of listings online. About 2 minutes, start to finish.</p>
          <div className="onboard-steps">
            <span><b>1</b> Point at a supplier</span>
            <span><b>2</b> Auto-price & generate</span>
            <span><b>3</b> Export your CSV</span>
          </div>
          <Link href="/tool" className="btn btn-lg">Get started</Link>
        </div>
      )}

      <div className="page-head boot-in" style={{ animationDelay: "0ms" }}>
        <h1 className="page-title">{greeting()}, {name || "there"} 👋</h1>
        <p className="page-sub">
          Your activity at a glance.
          {!loading && !displayName && (
            <>
              {" "}·{" "}
              <Link href="/settings" className="link-accent" style={{ fontSize: "inherit" }}>
                Set your name
              </Link>
            </>
          )}
        </p>
      </div>

      {needsAttention && (
        <div
          className="widget boot-in"
          style={{
            marginBottom: "1.25rem",
            animationDelay: "80ms",
            borderLeft: "3px solid var(--warning)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "1rem",
            flexWrap: "wrap",
          }}
        >
          <div>
            <div style={{ fontWeight: 700, fontSize: "0.94rem" }}>
              {needsAttention.keyword || "A recent batch"} needs a quick look
            </div>
            <div style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "0.2rem" }}>
              {needsAttention.critical_count} blocking issue{needsAttention.critical_count === 1 ? "" : "s"} would likely cause eBay to reject some rows.
            </div>
          </div>
          <Link href="/listings" className="btn btn-secondary">Review →</Link>
        </div>
      )}

      {/* Quick actions */}
      <div className="widget boot-in" style={{ marginBottom: "1.25rem", animationDelay: "120ms" }}>
        <div className="widget-title">Continue working</div>
        <div className="qa-row">
          <Link href="/tool" className="qa">
            <span className="qa-ico"><IconTag /></span>
            Create listing
          </Link>
          <Link href="/exports" className="qa">
            <span className="qa-ico"><IconDownload /></span>
            Export CSV
          </Link>
          <Link href="/docs" className="qa">
            <span className="qa-ico"><IconFile /></span>
            Documentation
          </Link>
        </div>
      </div>

      {/* Stat row */}
      {loading ? (
        <div className="grid-4 boot-in" style={{ marginBottom: "1.25rem", animationDelay: "240ms" }}>
          {[0,1,2,3].map((i) => (
            <div className="stat-widget" key={i}>
              <div className="skel skel-line" style={{ width: "50%" }} />
              <div className="skel" style={{ height: 28, width: "40%", margin: "0.6rem 0 0.3rem" }} />
              <div className="skel skel-line" style={{ width: "30%" }} />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid-4 boot-in" style={{ marginBottom: "1.25rem", animationDelay: "240ms" }}>
          <Link href="/billing" className="stat-widget clickable">
            <div className="sw-label">Current plan</div>
            <div className="sw-value" style={{ fontSize: "1.4rem" }}>{planName}</div>
            <div className="sw-trend" style={{ color: "var(--text-secondary)" }}>
              {plan === "none" ? "Free — upgrade any time" : `$${PLAN_INFO[plan].price}/mo`}
            </div>
            <div className="sw-link">Manage billing →</div>
          </Link>
          <Link href="/listings" className="stat-widget clickable">
            <div className="sw-label">
              Listings this month
              <span className="tip"><span className="tip-q">?</span><span className="tip-body">Counts every listing row generated across all your runs this month.</span></span>
            </div>
            <div className="sw-value"><CountUp end={used} /></div>
            <div className="sw-trend" style={{ color: "var(--text-secondary)" }}>of {limit.toLocaleString()} included</div>
            <div className="sw-link">View listings →</div>
          </Link>
          <div className="stat-widget">
            <div className="sw-label">Avg. per day</div>
            <div className="sw-value"><CountUp end={parseFloat(avgPerDay)} decimals={1} /></div>
            <div className="sw-trend" style={{ color: "var(--text-secondary)" }}>this billing cycle</div>
          </div>
          <div className="stat-widget">
            <div className="sw-label">Remaining this cycle</div>
            <div className="sw-value"><CountUp end={remaining} /></div>
            <div className="sw-trend" style={{ color: "var(--text-secondary)" }}>listings left</div>
          </div>
        </div>
      )}

      {/* Usage + activity */}
      <div className="grid-2-1 boot-in" style={{ animationDelay: "360ms" }}>
        <div className="widget">
          <div className="widget-title">Monthly usage</div>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "0.5rem" }}>
            <span style={{ color: "var(--text-secondary)" }}>{used.toLocaleString()} of {limit.toLocaleString()} listings · {remaining.toLocaleString()} remaining</span>
            <span style={{ fontWeight: 600 }}>{pct}%</span>
          </div>
          <UsageBar pct={pct} />
          <p style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "0.75rem" }}>
            Resets on {user ? new Date(user.usage_reset_at).toLocaleDateString(undefined, { month: "long", day: "numeric" }) : "—"}.
            {plan === "none" && (
              <>
                {" "}On the Free plan — <Link href="/billing" className="link-accent" style={{ fontSize: "inherit" }}>upgrade</Link> for up to 50,000/month.
              </>
            )}
          </p>
        </div>

        <div className="widget">
          <div className="widget-title">Recent activity</div>
          {runs && runs.length > 0 ? (
            <div>
              {runs.slice(0, 4).map((r) => (
                <div className="activity-item" key={r.id}>
                  <span className="activity-ico"><IconList /></span>
                  {r.keyword || "Untitled batch"} — {r.rows} listing{r.rows === 1 ? "" : "s"}
                  <span className="activity-time">{timeAgo(r.created_at)}</span>
                </div>
              ))}
            </div>
          ) : (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", lineHeight: 1.5 }}>
              Nothing yet. We&apos;ll keep track of your listing runs and exports here.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
