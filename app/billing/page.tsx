"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, PLAN_LIMITS, ENTERPRISE, annualPerMonth, annualTotal, ANNUAL_MONTHS_CHARGED, type PlanId } from "@/lib/plans";
import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import UsageBar from "@/components/UsageBar";
import { usePaddle } from "@/lib/usePaddle";
import { ANNUAL_AVAILABLE, type BillingCycle } from "@/lib/paddle";
import { showToast } from "@/components/ToastHost";
import { IconDownload, IconCard } from "@/components/Icons";

type Row = {
  plan: PlanId;
  listings_used_this_month: number;
  usage_reset_at: string;
  created_at: string;
  stripe_subscription_status: string | null;
  store_limit: number;
};

type Invoice = {
  id: string;
  date: string;
  status: string;
  amount: string | null;
  invoiceUrl: string | null;
};

function invoiceBadgeClass(status: string): string {
  switch (status) {
    case "paid":
    case "completed":
      return "lj-badge-ok";
    case "past_due":
      return "lj-badge-warn";
    case "canceled":
      return "lj-badge-err";
    default:
      return "lj-badge-neutral";
  }
}

const PLANS: { id: Exclude<PlanId, "none">; tagline: string }[] = [
  { id: "starter", tagline: "Getting started with dropshipping" },
  { id: "professional", tagline: "Running a steady eBay store" },
  { id: "business", tagline: "Your full-time operation" },
];

export default function BillingPage() {
  const [row, setRow] = useState<Row | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState("");
  const [email, setEmail] = useState("");
  const [canceling, setCanceling] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [portalLoading, setPortalLoading] = useState(false);
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [invoicesError, setInvoicesError] = useState("");
  const { ready: paddleReady, error: paddleError, openCheckout } = usePaddle();
  // Which billing period the plan table is showing (and would check out
  // with). Defaults to monthly — the lower commitment is the right thing
  // to show first, and the annual saving is more persuasive as an
  // opt-in than as a price the customer has to talk themselves down from.
  const [cycle, setCycle] = useState<BillingCycle>("monthly");
  const [storeCount, setStoreCount] = useState(1);
  const [storeCountTouched, setStoreCountTouched] = useState(false);
  const [savingStoreCount, setSavingStoreCount] = useState(false);
  const [activeStoreCount, setActiveStoreCount] = useState(1);

  async function load() {
    const { data: s } = await supabaseBrowser.auth.getSession();
    if (!s.session) return;
    setUserId(s.session.user.id);
    setEmail(s.session.user.email ?? "");
    const { data, error } = await supabaseBrowser
      .from("users")
      .select("plan, listings_used_this_month, usage_reset_at, created_at, stripe_subscription_status, store_limit")
      .eq("id", s.session.user.id)
      .single();
    if (data) {
      setRow(data as Row);
      // Only seed from the account's real value before the customer has
      // touched the stepper themselves — avoids clobbering an in-progress
      // edit if load() re-runs (e.g. the post-checkout refresh timer).
      if (!storeCountTouched) setStoreCount((data as Row).store_limit || 1);
    } else if (error) {
      // Surfaced, not thrown — a failed load (e.g. a pending DB migration)
      // should show a retryable error state below, never crash the page.
      console.error("Failed to load billing info", error);
    }
    // How many stores are actually in use, so the stepper can't be set
    // below what the customer is already running.
    const { count, error: storesError } = await supabaseBrowser
      .from("stores")
      .select("id", { count: "exact", head: true })
      .eq("user_id", s.session.user.id)
      .eq("status", "active");
    if (storesError) console.error("Failed to load active store count", storesError);
    setActiveStoreCount(count ?? 1);
    setLoading(false);
  }

  async function loadInvoices() {
    const { data: sessionData } = await supabaseBrowser.auth.getSession();
    const token = sessionData.session?.access_token;
    if (!token) {
      setInvoices([]);
      return;
    }
    try {
      const res = await fetch("/api/billing/transactions", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        setInvoicesError(data.error || "Couldn't load your billing history.");
        setInvoices([]);
        return;
      }
      setInvoices((data.transactions as Invoice[]) ?? []);
    } catch {
      setInvoicesError("Couldn't reach the server.");
      setInvoices([]);
    }
  }

  useEffect(() => {
    load();
    loadInvoices();

    // Returning from a successful Paddle checkout
    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("checkout") === "success") {
      showToast("Subscription confirmed — welcome aboard!");
      window.history.replaceState({}, "", "/billing");
      // Webhook may take a few seconds; refresh plan data shortly after
      setTimeout(load, 4000);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function managePaymentMethod() {
    setPortalLoading(true);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        showToast("Your session expired — please log in again.", "error");
        return;
      }
      const res = await fetch("/api/billing/portal-session", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        showToast(data.error || "Couldn't open the payment portal.", "error");
        return;
      }
      window.open(data.url, "_blank", "noopener,noreferrer");
    } catch {
      showToast("Couldn't reach the server. Please try again.", "error");
    } finally {
      setPortalLoading(false);
    }
  }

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

  async function updateStoreCount() {
    setSavingStoreCount(true);
    try {
      const { data: sessionData } = await supabaseBrowser.auth.getSession();
      const token = sessionData.session?.access_token;
      if (!token) {
        showToast("Your session expired — please log in again.", "error");
        return;
      }
      const res = await fetch("/api/update-store-quantity", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ store_count: storeCount }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Couldn't update your store count.", "error");
        return;
      }
      showToast(data.message || "Store count updated.");
      setStoreCountTouched(false);
      setTimeout(load, 4000);
    } catch {
      showToast("Couldn't reach the server. Please try again.", "error");
    } finally {
      setSavingStoreCount(false);
    }
  }

  const plan: PlanId = row?.plan && row.plan in PLAN_LIMITS ? row.plan : "none";
  const limit = PLAN_LIMITS[plan] * (row?.store_limit ?? 1);
  const used = row?.listings_used_this_month ?? 0;
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const pendingCancel = row?.stripe_subscription_status === "canceled" && plan !== "none";
  // The webhook keeps the plan on past_due (one failed charge that Paddle
  // retries) rather than revoking access — so the only thing telling the
  // customer their card failed is this banner. Without it they'd find out
  // when the retries run out and the plan actually cancels.
  const pastDue = row?.stripe_subscription_status === "past_due";
  const paused = row?.stripe_subscription_status === "paused";
  const onFree = plan === "none";

  return (
    <AppShell title="Billing & usage">
      {loading ? (
        <div className="lj-card lj-card-pad">
          <div className="lj-skel" style={{ height: 14, width: "35%" }} />
          <div className="lj-skel" style={{ height: 26, width: "22%", margin: "var(--lj-s3) 0" }} />
          <div className="lj-skel" style={{ height: 12, width: "50%" }} />
        </div>
      ) : !row ? (
        <EmptyState
          icon={<IconCard />}
          title="Couldn't load your billing info"
          description="Something went wrong loading your plan and usage. Try again in a moment."
          actionLabel="Retry"
          onAction={load}
        />
      ) : (
        <>
          <div className="lj-billing-grid">
            <div className="lj-card">
              <div className="lj-card-head">
                <h2 className="lj-h2">Current plan</h2>
                <span className={`lj-badge ${pastDue ? "lj-badge-err" : pendingCancel || paused ? "lj-badge-warn" : "lj-badge-ok"}`}>
                  {pastDue ? "Payment failed" : paused ? "Paused" : pendingCancel ? "Ending soon" : "Active"}
                </span>
              </div>
              <div className="lj-card-section">
                <div style={{ display: "flex", alignItems: "baseline", gap: "var(--lj-s2)", marginBottom: "var(--lj-s3)" }}>
                  <span className="lj-h1">{PLAN_INFO[plan].name}</span>
                  <span className="lj-caption">
                    {onFree ? "Free forever" : `$${PLAN_INFO[plan].price}/mo`}
                  </span>
                </div>
                {onFree && (
                  <p className="lj-caption" style={{ marginBottom: "var(--lj-s3)" }}>
                    {PLAN_INFO.none.listings} listings/month, up to {PLAN_INFO.none.daily}/day.
                    Upgrade below for more volume and no daily cap.
                  </p>
                )}
                {pastDue && (
                  <div className="lj-banner lj-banner-err" style={{ marginBottom: "var(--lj-s3)" }}>
                    <span className="lj-banner-dot" />
                    <div className="lj-banner-body">
                      <strong>Your last payment failed.</strong> Update your payment method to keep
                      your plan — we&apos;ll retry the charge automatically. Your {PLAN_INFO[plan].name}{" "}
                      plan is still active for now.
                    </div>
                    <div className="lj-banner-actions">
                      <button
                        className="lj-btn lj-btn-primary lj-btn-sm"
                        onClick={managePaymentMethod}
                        disabled={portalLoading}
                      >
                        {portalLoading ? (<><span className="lj-spinner" />Opening…</>) : "Update payment method"}
                      </button>
                    </div>
                  </div>
                )}
                {paused && (
                  <div className="lj-banner lj-banner-warn" style={{ marginBottom: "var(--lj-s3)" }}>
                    <span className="lj-banner-dot" />
                    <div className="lj-banner-body">
                      Your subscription is paused. Your {PLAN_INFO[plan].name} plan stays active until
                      it resumes or cancels.
                    </div>
                  </div>
                )}
                {pendingCancel && (
                  <div className="lj-banner lj-banner-warn" style={{ marginBottom: "var(--lj-s3)" }}>
                    <span className="lj-banner-dot" />
                    <div className="lj-banner-body">
                      Your plan is set to cancel at the end of this billing period.
                      You&apos;ll keep access until then.
                    </div>
                  </div>
                )}
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "var(--lj-s2)" }}>
                  <span className="lj-caption">Monthly usage</span>
                  <span className="lj-caption lj-mono" style={{ color: "var(--lj-ink)", fontWeight: 600 }}>{pct}%</span>
                </div>
                <UsageBar pct={pct} />
                <div className="lj-detail-list" style={{ marginTop: "var(--lj-s4)" }}>
                  <div className="lj-detail-line"><span className="k">Listings</span><span className="v lj-mono">{used.toLocaleString()} / {limit.toLocaleString()}</span></div>
                  <div className="lj-detail-line"><span className="k">{pendingCancel ? "Ends" : onFree ? "Usage resets" : "Renews"}</span><span className="v">{new Date(row.usage_reset_at).toLocaleDateString(undefined, { month: "long", day: "numeric" })}</span></div>
                  <div className="lj-detail-line"><span className="k">Member since</span><span className="v">{new Date(row.created_at).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</span></div>
                </div>

                {!onFree && (
                  <div style={{ marginTop: "var(--lj-s4)" }}>
                    <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={managePaymentMethod} disabled={portalLoading}>
                      {portalLoading ? (<><span className="lj-spinner" />Opening…</>) : "Manage payment method"}
                    </button>
                    <p className="lj-caption" style={{ marginTop: "var(--lj-s2)" }}>
                      Opens Paddle&apos;s secure portal to update or replace the card on file.
                    </p>
                  </div>
                )}

                {!pendingCancel && !onFree && (
                  <div style={{ marginTop: "var(--lj-s4)" }}>
                    {!confirmCancel ? (
                      <button className="lj-btn lj-btn-danger lj-btn-sm" onClick={() => setConfirmCancel(true)}>
                        Cancel plan
                      </button>
                    ) : (
                      <div style={{ background: "var(--lj-inset)", borderRadius: "var(--lj-r-md)", padding: "var(--lj-s3)" }}>
                        <p className="lj-caption" style={{ marginBottom: "var(--lj-s3)" }}>
                          You&apos;ll keep {PLAN_INFO[plan].name} access until the end of this
                          billing period, then it won&apos;t renew. Continue?
                        </p>
                        <div style={{ display: "flex", gap: "var(--lj-s2)" }}>
                          <button className="lj-btn lj-btn-danger lj-btn-sm" onClick={cancelSubscription} disabled={canceling}>
                            {canceling ? (<><span className="lj-spinner" />Canceling…</>) : "Yes, cancel"}
                          </button>
                          <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => setConfirmCancel(false)} disabled={canceling}>
                            Never mind
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            <div className="lj-card">
              <div className="lj-card-head">
                <h2 className="lj-h2">Invoices</h2>
              </div>
              <div className="lj-card-section">
                {invoices === null ? (
                  <>
                    <div className="lj-skel" style={{ height: 14, width: "80%", marginBottom: "var(--lj-s3)" }} />
                    <div className="lj-skel" style={{ height: 14, width: "60%" }} />
                  </>
                ) : invoicesError ? (
                  <p className="lj-caption">
                    {invoicesError} Paddle also emails a receipt to {email || "your account email"} for every payment.
                  </p>
                ) : invoices.length === 0 ? (
                  <p className="lj-caption">
                    {onFree
                      ? "No invoices yet — you're on the Free plan. Upgrade to start a billing history here."
                      : `No invoices yet. Paddle also emails a receipt to ${email || "your account email"} for every payment.`}
                  </p>
                ) : (
                  <div className="lj-detail-list">
                    {invoices.map((inv) => (
                      <div className="lj-detail-line" key={inv.id}>
                        <span className="k">
                          {inv.date
                            ? new Date(inv.date).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })
                            : "—"}
                        </span>
                        <span className="v" style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)" }}>
                          <span className="lj-mono">{inv.amount ?? "—"}</span>
                          <span className={`lj-badge ${invoiceBadgeClass(inv.status)}`}>{inv.status.replace("_", " ")}</span>
                          {inv.invoiceUrl && (
                            <a
                              href={inv.invoiceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="lj-link-quiet"
                              title="Download invoice PDF"
                              aria-label="Download invoice PDF"
                            >
                              <IconDownload />
                            </a>
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="lj-card" style={{ marginBottom: "var(--lj-s5)" }}>
            <div className="lj-card-head">
              <h2 className="lj-h2">Stores</h2>
            </div>
            <div className="lj-card-section">
              <div className="lj-setting-row">
                <div className="lj-setting-info">
                  <div className="lj-setting-title">Number of stores</div>
                  <div className="lj-setting-desc">
                    {onFree
                      ? "Each store is fully isolated — its own supplier, pricing, and dedupe history. Set how many you need, then pick a plan below."
                      : `You're currently set up for ${row?.store_limit ?? 1} store${(row?.store_limit ?? 1) === 1 ? "" : "s"}. Each additional store adds to your subscription.`}
                  </div>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "var(--lj-s3)" }}>
                  <div className="lj-seg" role="group" aria-label="Number of stores">
                    <button
                      type="button"
                      className="lj-seg-btn"
                      onClick={() => { setStoreCount((n) => Math.max(1, n - 1)); setStoreCountTouched(true); }}
                      disabled={storeCount <= 1 || (!onFree && storeCount <= activeStoreCount)}
                      aria-label="Fewer stores"
                      title={
                        !onFree && storeCount <= activeStoreCount
                          ? `You have ${activeStoreCount} active store${activeStoreCount === 1 ? "" : "s"} — archive one first to go lower.`
                          : undefined
                      }
                    >
                      −
                    </button>
                    <span className="lj-mono" style={{ minWidth: 28, textAlign: "center" }}>{storeCount}</span>
                    <button
                      type="button"
                      className="lj-seg-btn"
                      onClick={() => { setStoreCount((n) => Math.min(500, n + 1)); setStoreCountTouched(true); }}
                      aria-label="More stores"
                    >
                      +
                    </button>
                  </div>
                  {!onFree && storeCount !== (row?.store_limit ?? 1) && (
                    <button className="lj-btn lj-btn-primary lj-btn-sm" onClick={updateStoreCount} disabled={savingStoreCount}>
                      {savingStoreCount ? (<><span className="lj-spinner" />Saving…</>) : "Update"}
                    </button>
                  )}
                </div>
              </div>
              {!onFree && (
                <p className="lj-caption" style={{ marginTop: "var(--lj-s2)" }}>
                  Changing your store count updates this billing period&apos;s charge on a prorated basis.
                </p>
              )}
              {!onFree && storeCount <= activeStoreCount && (
                <p className="lj-caption" style={{ marginTop: "var(--lj-s2)" }}>
                  You have {activeStoreCount} active store{activeStoreCount === 1 ? "" : "s"} — archive one
                  from the <Link href="/stores" className="lj-link-quiet">Stores</Link> page before lowering this further.
                </p>
              )}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--lj-s3)", marginBottom: "var(--lj-s3)", flexWrap: "wrap" }}>
            <h2 className="lj-h2" style={{ margin: 0 }}>Plans</h2>
            {ANNUAL_AVAILABLE && (
              <div className="billing-toggle" role="group" aria-label="Billing period">
                <button
                  type="button"
                  className={`billing-toggle-btn ${cycle === "monthly" ? "active" : ""}`}
                  onClick={() => setCycle("monthly")}
                  aria-pressed={cycle === "monthly"}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  className={`billing-toggle-btn ${cycle === "annual" ? "active" : ""}`}
                  onClick={() => setCycle("annual")}
                  aria-pressed={cycle === "annual"}
                >
                  Annual
                  <span className="billing-toggle-save">{12 - ANNUAL_MONTHS_CHARGED} months free</span>
                </button>
              </div>
            )}
          </div>
          <div className="lj-card">
            {PLANS.map((p) => {
              const active = plan === p.id && !pendingCancel;
              const featured = p.id === "professional";
              return (
                <div key={p.id} className={`lj-plan-row ${active ? "current" : ""}`}>
                  <div>
                    <div className="lj-plan-name">
                      {PLAN_INFO[p.id].name}
                      {featured && !active && <span className="lj-badge lj-badge-gold plain">Most popular</span>}
                      {active && <span className="lj-badge lj-badge-ok">Current</span>}
                    </div>
                    <div className="lj-plan-desc">{p.tagline}</div>
                  </div>
                  <div className="lj-plan-quota">
                    {PLAN_INFO[p.id].listings.toLocaleString()}/mo
                  </div>
                  <div className="lj-plan-price">
                    ${cycle === "annual" ? annualPerMonth(PLAN_INFO[p.id].price) : PLAN_INFO[p.id].price}
                    <small>/mo</small>
                    {cycle === "annual" && (
                      <small style={{ display: "block" }}>
                        ${annualTotal(PLAN_INFO[p.id].price)} billed yearly
                      </small>
                    )}
                  </div>
                  {active ? (
                    <button className="lj-btn lj-btn-outline lj-btn-sm" disabled>Current plan</button>
                  ) : (
                    <button
                      className={`lj-btn lj-btn-sm ${featured ? "lj-btn-primary" : "lj-btn-outline"}`}
                      disabled={!paddleReady}
                      onClick={() => openCheckout(p.id, userId, email, storeCount, cycle)}
                      title={paddleReady ? undefined : (paddleError || "Checkout is still connecting — try again in a moment")}
                    >
                      {paddleReady ? `Choose ${PLAN_INFO[p.id].name}` : paddleError ? "Unavailable" : "Connecting…"}
                    </button>
                  )}
                </div>
              );
            })}
            <div className="lj-plan-row">
              <div>
                <div className="lj-plan-name">{ENTERPRISE.name}</div>
                <div className="lj-plan-desc">Custom limits for large operations.</div>
              </div>
              <div className="lj-plan-quota">Custom limits</div>
              <div className="lj-plan-price">{ENTERPRISE.priceLabel}<small>/mo</small></div>
              <a href={ENTERPRISE.contact} className="lj-btn lj-btn-outline lj-btn-sm">Contact us</a>
            </div>
          </div>

          <p className="lj-caption" style={{ marginTop: "var(--lj-s4)", textAlign: "center" }}>
            {paddleError ? (
              paddleError + " Plan buttons will activate once payments are connected."
            ) : (
              <>
                Payments are processed securely by Paddle. Cancel any time — see our{" "}
                <Link href="/refund-policy" className="lj-link-quiet">refund policy</Link>.
              </>
            )}
          </p>
        </>
      )}
    </AppShell>
  );
}
