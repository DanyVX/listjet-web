import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { reportError } from "@/lib/observability";

/**
 * GET /api/admin/overview
 *
 * The numbers you'd otherwise open the Supabase SQL editor to get:
 * signups, paying customers by plan, listings generated, and the health
 * of the job queue.
 *
 * Access is gated on ADMIN_EMAILS — a server-only comma-separated list.
 * Deliberately NOT a database flag: an `is_admin` column is one bad
 * update away from privilege escalation, whereas changing this list
 * requires access to the deploy environment. Unset means nobody gets in,
 * so forgetting to configure it fails closed.
 *
 * Everything here reads with the service-role client (which bypasses
 * RLS) and returns aggregates across all users — that's exactly why the
 * gate above the query has to be airtight.
 */

export const dynamic = "force-dynamic";

function adminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
}

export async function GET(req: NextRequest) {
  const allowed = adminEmails();

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }

  const email = (authData.user.email ?? "").toLowerCase();
  // 404, not 403: a non-admin shouldn't learn this endpoint exists.
  if (allowed.length === 0 || !allowed.includes(email)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const now = Date.now();
  const since24h = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const since7d = new Date(now - 7 * 24 * 60 * 60 * 1000).toISOString();

  try {
    const [users, stores, runs, jobs] = await Promise.all([
      admin.from("users").select("id, email, plan, listings_used_this_month, created_at, stripe_subscription_status"),
      admin.from("stores").select("id, marketplace, created_at"),
      admin.from("generation_runs").select("id, created_at, rows"),
      admin.from("generation_jobs").select("id, status, created_at, granted"),
    ]);

    const firstError = users.error || stores.error || runs.error || jobs.error;
    if (firstError) {
      reportError("admin overview query failed", firstError);
      return NextResponse.json({ error: "Couldn't load the overview." }, { status: 500 });
    }

    const userRows = users.data ?? [];
    const storeRows = stores.data ?? [];
    const runRows = runs.data ?? [];
    const jobRows = jobs.data ?? [];

    const byPlan: Record<string, number> = {};
    for (const u of userRows) byPlan[u.plan ?? "none"] = (byPlan[u.plan ?? "none"] ?? 0) + 1;

    const byMarketplace: Record<string, number> = {};
    for (const s of storeRows) {
      const m = s.marketplace ?? "unknown";
      byMarketplace[m] = (byMarketplace[m] ?? 0) + 1;
    }

    const jobsByStatus: Record<string, number> = {};
    for (const j of jobRows) jobsByStatus[j.status] = (jobsByStatus[j.status] ?? 0) + 1;

    const listingsIn = (isoSince: string) =>
      runRows
        .filter((r) => r.created_at >= isoSince)
        .reduce((sum, r) => sum + (r.rows ?? 0), 0);

    // Paying = anything other than the 'none' plan. Status is tracked
    // separately because past_due customers are still entitled during
    // the grace period (see the Paddle webhook route) and should not
    // silently disappear from this count.
    const paying = userRows.filter((u) => (u.plan ?? "none") !== "none");

    return NextResponse.json({
      generatedAt: new Date().toISOString(),
      users: {
        total: userRows.length,
        new24h: userRows.filter((u) => u.created_at >= since24h).length,
        new7d: userRows.filter((u) => u.created_at >= since7d).length,
        byPlan,
      },
      revenue: {
        payingCustomers: paying.length,
        pastDue: userRows.filter((u) => u.stripe_subscription_status === "past_due").length,
      },
      stores: { total: storeRows.length, byMarketplace },
      listings: {
        total: runRows.reduce((sum, r) => sum + (r.rows ?? 0), 0),
        last24h: listingsIn(since24h),
        last7d: listingsIn(since7d),
        runs: runRows.length,
      },
      queue: {
        byStatus: jobsByStatus,
        // Anything queued for more than 5 minutes means the worker is not
        // draining the queue — the single most useful number on this page.
        stuck: jobRows.filter(
          (j) => j.status === "queued" && now - new Date(j.created_at).getTime() > 5 * 60 * 1000
        ).length,
      },
      recentSignups: userRows
        .slice()
        .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
        .slice(0, 10)
        .map((u) => ({ email: u.email, plan: u.plan, created_at: u.created_at })),
    });
  } catch (err) {
    reportError("admin overview failed", err);
    return NextResponse.json({ error: "Couldn't load the overview." }, { status: 500 });
  }
}
