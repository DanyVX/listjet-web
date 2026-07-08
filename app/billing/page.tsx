"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, PLAN_LIMITS, type PlanId } from "@/lib/plans";
import AppShell from "@/components/AppShell";
import UsageBar from "@/components/UsageBar";
import { usePaddle } from "@/lib/usePaddle";
import { showToast } from "@/components/ToastHost";
import { IconCard } from "@/components/Icons";

type Row = {
  plan: PlanId;
  listings_used_this_month: number;
  usage_reset_at: string;
  created_at: string;
  stripe_subscription_status: string | null;
};

const PLANS: { id: Exclude<PlanId, "none">; tagline: string }[] = [
  { id: "starter", tagline: "For testing the waters" },
  { id: "pro", tagline: "For sellers who move volume" },
  { id: "max", tagline: "For high-volume resellers" },
];

export default function BillingPage() {
  const [row, setRow] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [canceling, setCanceling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { ready: paddleReady, error: paddleError, openCheckout } = usePaddle();

  async function load() {
    const { data: s } = await supabaseBrowser.auth.getSession();
    if (!s.session) return;
    setUserId(s.session.user.id);
    setEmail(s.session.user.email ?? "");
    const { data } = await supabaseBrowser
      .from("users")
      .select("plan, listings_used_this_month, usage_reset_at, created_at, stripe_subscription_status")
      .eq("id", s.session.user.id)
      .single();
    if (data) setRow(data as Row);
    setLoading(false);
  }

  useEffect(() => {
    load();

    // Returning from a successful Paddle checkout
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("checkout") === "success") {
      showToast("Subscription confirmed — welcome aboard!");
      window.history.replaceState({}, "", "/billing");
      // Webhook may take a few seconds; refresh plan data shortly after
      setTimeout(load, 4000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function cancelSubscription() {
    setCanceling(true);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        showToast("Your session expired — please log in again.", "error");
        return;
      }
      const res = await fetch("/api/cancel-subscription", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Couldn't cancel your subscription.", "error");
        return;
      }
      showToast(data.message || "Your subscription will cancel at the end of this billing period.");
      setConfirmCancel(false);
      await load();
    } catch {
      showToast("Couldn't reach the server. Please try again.", "error");
    } finally {
      setCanceling(false);
    }
  }

  const plan = row?.plan ?? "none";
  const limit = plan === "none" ? 0 : PLAN_LIMITS[plan];
  const used = row?.listings_used_this_month ?? 0;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const pendingCancel = row?.stripe_subscription_status === "canceled" && plan !== "none";

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Billing & Usage</h1>
        <p className="page-sub">Manage your plan, usage, and payment history.</p>
      </div>

      {loading ? (
        <div className="widget"><div className="skel skel-line" style={{ width: "40%" }} /><div className="skel" style={{ height: 30, width: "25%", margin: "0.6rem 0" }} /></div>
      ) : (
        <>
          <div className="grid-2-1" style={{ marginBottom: "1.25rem" }}>
            <div className="widget">
              <div className="widget-title">Current plan</div>
              {plan === "none" ? (
                <>
                  <div style={{ fontSize: "1.4rem", fontWeight: 800, marginBottom: "0.35rem" }}>No active plan</div>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1.1rem" }}>Pick a plan below to start generating listings.</p>
                </>
              ) : (
                <>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.9rem" }}>
                    <span style={{ fontSize: "1.4rem", fontWeight: 800 }}>{PLAN_INFO[plan].name}</span>
                    <span className={`badge-pill ${pendingCancel ? "warn" : "ok"}`}>
                      {pendingCancel ? "Ending soon" : "✓ Active"}
                    </span>
                  </div>
                  {pendingCancel && (
                    <div className="alert info" style={{ marginBottom: "0.9rem" }}>
                      Your plan is set to cancel at the end of this billing period. You&apos;ll keep access until then.
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                    <span style={{ color: "var(--text-secondary)" }}>Monthly usage</span>
                    <span style={{ fontWeight: 600 }}>{pct}%</span>
                  </div>
                  <UsageBar pct={pct} />
                  <div className="detail-rows">
                    <div className="detail-line"><span className="dl-label">Listings</span><span className="dl-value">{used.toLocaleString()} / {limit.toLocaleString()}</span></div>
                    <div className="detail-line"><span className="dl-label">Price</span><span className="dl-value">${PLAN_INFO[plan].price}/mo</span></div>
                    <div className="detail-line"><span className="dl-label">{pendingCancel ? "Ends" : "Renews"}</span><span className="dl-value">{new Date(row!.usage_reset_at).toLocaleDateString(undefined, { month: "long", day: "numeric" })}</span></div>
                    <div className="detail-line"><span className="dl-label">Member since</span><span className="dl-value">{new Date(row!.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span></div>
                    <div className="detail-line"><span className="dl-label">Status</span><span className="dl-value" style={{ color: pendingCancel ? "var(--warning)" : "var(--success)" }}>{pendingCancel ? "Canceling" : "Active"}</span></div>
                  </div>

                  {!pendingCancel && (
                    <div style={{ marginTop: "1.1rem" }}>
                      {!confirmCancel ? (
                        <button className="btn btn-danger btn-sm" onClick={() => setConfirmCancel(true)}>
                          Cancel plan
                        </button>
                      ) : (
                        <div className="reveal visible" style={{ background: "var(--bg-card-inset)", borderRadius: "var(--radius-input)", padding: "0.9rem" }}>
                          <p style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginBottom: "0.75rem", lineHeight: 1.5 }}>
                            You&apos;ll keep {PLAN_INFO[plan].name} access until the end of this billing period, then it won&apos;t renew. Continue?
                          </p>
                          <div style={{ display: "flex", gap: "0.6rem" }}>
                            <button
                              className="btn btn-danger btn-sm"
                              onClick={cancelSubscription}
                              disabled={canceling}
                            >
                              {canceling ? (<><span className="spinner" style={{ borderTopColor: "var(--error)", borderColor: "rgba(220,38,38,0.25)" }} />Canceling…</>) : "Yes, cancel"}
                            </button>
                            <button className="btn btn-secondary btn-sm" onClick={() => setConfirmCancel(false)} disabled={canceling}>
                              Never mind
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="widget">
              <div className="widget-title">Invoices</div>
              <div className="mini-empty">
                <div className="mini-ico"><IconCard /></div>
                <p>Your receipts and payment history will appear here after your first payment.</p>
              </div>
            </div>
          </div>

          <div className="widget-title" style={{ marginBottom: "0.75rem" }}>Available plans</div>
          <div className="grid-3">
            {PLANS.map((p) => {
              const active = plan === p.id && !pendingCancel;
              return (
                <div key={p.id} className={`price-card ${p.id === "pro" ? "featured" : ""}`}>
                  {p.id === "pro" && !active && <div className="price-badge">Most popular</div>}
                  {active && <div className="active-tag">✓ Active plan</div>}
                  <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: p.id === "pro" ? "0.5rem 0 0.75rem" : "0 0 0.75rem" }}>{PLAN_INFO[p.id].name}</h3>
                  <div className="price-num">${PLAN_INFO[p.id].price}<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                  <p className="price-desc">{p.tagline}</p>
                  <ul className="price-feat">
                    <li>{PLAN_INFO[p.id].listings.toLocaleString()} listings / month</li>
                    <li>Any supplier</li>
                    <li>CSV export</li>
                  </ul>
                  <p className="price-example">≈ {Math.round(PLAN_INFO[p.id].listings / 30)} listings/day at full volume</p>
                  {active ? (
                    <button className="btn btn-secondary btn-lg" style={{ width: "100%" }} disabled>Current plan</button>
                  ) : (
                    <button
                      className={`btn ${p.id === "pro" ? "btn-primary" : "btn-secondary"} btn-lg`}
                      style={{ width: "100%" }}
                      disabled={!paddleReady}
                      onClick={() => openCheckout(p.id, userId, email)}
                    >
                      {paddleReady ? `Choose ${PLAN_INFO[p.id].name}` : "Payments coming soon"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.82rem", marginTop: "1.25rem", textAlign: "center" }}>
            {paddleError ? (
              paddleError + " Plan buttons will activate once payments are connected."
            ) : (
              <>
                Payments are processed securely by Paddle. Cancel any time — see our{" "}
                <Link href="/refund-policy">refund policy</Link>.
              </>
            )}
          </p>
        </>
      )}
    </AppShell>
  );
}
