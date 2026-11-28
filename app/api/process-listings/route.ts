import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PLAN_LIMITS, PLAN_DAILY_LIMITS, type PlanId } from "@/lib/plans";
import { resolveOwnedStore } from "@/lib/stores-server";
import { reportError } from "@/lib/observability";

export const maxDuration = 300; // allow long generations (Vercel Pro; hobby caps lower)

/*
 * /api/process-listings
 * ----------------------
 * Proxies generation requests to the ListJet Python API (server.py).
 * Requires a logged-in user with remaining monthly AND daily quota.
 * Accounts without a paid subscription get the Free tier allowance.
 *
 * Quota is reserved ATOMICALLY via the reserve_listing_usage() Postgres
 * function (see supabase-migration-atomic-usage.sql) *before* the backend
 * is called, and whatever isn't actually used is released afterward. A
 * plain read-then-write here would let two concurrent requests (double
 * click, two tabs, a retried request) both read the same "used so far"
 * value and both proceed — each generating up to the full remaining
 * quota, letting a customer blow past their plan's limit. The reservation
 * function locks the user's row for the duration of the check+increment,
 * so a second concurrent request serializes behind the first instead of
 * racing it.
 *
 * Env vars:
 *   PYTHON_API_URL  e.g. https://listjet-api.onrender.com   (required in prod)
 *   PYTHON_API_KEY  must match LISTJET_API_KEY on the Python service
 */

// modest per-instance rate limit (kept as a secondary safety net — the
// atomic reservation above is what actually enforces plan limits)
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  rec.n += 1;
  return rec.n > 4; // 4 generations/min/IP
}

type ReserveResult = {
  granted: number;
  monthly_used: number;
  monthly_remaining: number;
  daily_used: number;
  daily_remaining: number | null;
};

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (limited(ip)) {
    return NextResponse.json(
      { error: "Too many generations at once — wait a minute and retry." },
      { status: 429 }
    );
  }

  // ── 1. Verify the logged-in user ──
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json(
      { error: "Please log in to generate listings." },
      { status: 401 }
    );
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Your session expired — please log in again." },
      { status: 401 }
    );
  }
  const userId = authData.user.id;

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, store_limit")
    .eq("id", userId)
    .single();

  if (userError || !userRow) {
    return NextResponse.json(
      { error: "Could not load your account. Try refreshing the page." },
      { status: 500 }
    );
  }

  const plan = (userRow.plan as PlanId) in PLAN_LIMITS ? (userRow.plan as PlanId) : "none";

  // Free accounts spend from the eBay API keyset quota that every customer
  // shares, so a throwaway signup can drain the pool paying customers rely
  // on. Requiring a confirmed email raises the cost of churning out fake
  // accounts. Paid users are exempt: they've already put a real card
  // through Paddle, which is far stronger proof than an email round-trip.
  if (plan === "none" && !authData.user.email_confirmed_at) {
    return NextResponse.json(
      { error: "Please confirm your email address first — check your inbox for the confirmation link." },
      { status: 403 }
    );
  }
  // Quota scales with how many stores the account is entitled to (not how
  // many it's actually created) — predictable, and matches "billing scales
  // by store count" without a separate quota table.
  const storeMultiplier = userRow.store_limit ?? 1;
  const limit = PLAN_LIMITS[plan] * storeMultiplier;
  const dailyLimit = PLAN_DAILY_LIMITS[plan] * storeMultiplier;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const storeResolution = await resolveOwnedStore(admin, userId, body.store_id);
  if ("error" in storeResolution) return storeResolution.error;
  const { store } = storeResolution;

  // Direct-listing mode: the user supplies exact eBay item numbers instead
  // of a supplier+keyword search. Quota is reserved per item number.
  const itemIds = Array.isArray(body.item_ids)
    ? [...new Set(body.item_ids.map((v) => String(v).trim()).filter((v) => /^\d{9,19}$/.test(v)))]
    : [];
  if (Array.isArray(body.item_ids) && body.item_ids.length > 0 && itemIds.length === 0) {
    return NextResponse.json(
      { error: "None of those look like eBay item numbers — they're the 9-19 digit numbers in a listing's URL." },
      { status: 400 }
    );
  }
  // Stays at 200 while /api/jobs allows 500. This route is synchronous and
  // still bounded by Vercel's 300s function ceiling, so a 500-item run here
  // would be accepted and then guaranteed to time out. The higher cap is a
  // property of the job queue (no request attached), not of the product —
  // see MAX_ITEMS_PER_RUN in lib/generation-request.ts.
  if (itemIds.length > 200) {
    return NextResponse.json(
      { error: "Up to 200 item numbers per run — split larger batches into multiple runs." },
      { status: 400 }
    );
  }

  const requestedMax = itemIds.length > 0
    ? itemIds.length
    : typeof body.max_items === "number" && body.max_items > 0 ? Math.floor(body.max_items) : 25;

  // ── 2. Reserve quota atomically — this is the actual enforcement point ──
  // Daily-usage columns arrive via supabase-migration-daily-usage.sql; the
  // reservation function tolerates missing/null values, but if the
  // function itself doesn't exist yet (migration not applied), fail
  // closed with a clear message rather than silently skipping quota
  // enforcement.
  const { data: reserveRows, error: reserveError } = await admin.rpc("reserve_listing_usage", {
    p_user_id: userId,
    p_requested: requestedMax,
    p_monthly_limit: limit,
    p_daily_limit: dailyLimit,
    p_daily_tracking: true,
  });

  if (reserveError) {
    reportError("reserve_listing_usage failed", reserveError);
    return NextResponse.json(
      { error: "Could not check your usage quota. Please try again in a moment." },
      { status: 503 }
    );
  }

  const reserved = (Array.isArray(reserveRows) ? reserveRows[0] : reserveRows) as ReserveResult | undefined;
  if (!reserved) {
    return NextResponse.json(
      { error: "Could not check your usage quota. Please try again in a moment." },
      { status: 503 }
    );
  }

  if (reserved.granted <= 0) {
    const dailyBound = reserved.daily_remaining !== null && reserved.daily_remaining <= 0;
    const msg = dailyBound
      ? `You've hit your plan's daily limit of ${dailyLimit.toLocaleString()} listings. It resets at midnight UTC — or upgrade for a higher daily cap.`
      : plan === "none"
      ? `You've used all ${limit.toLocaleString()} free listings this month. Upgrade to keep generating.`
      : `You've used all ${limit.toLocaleString()} listings included in your plan this month. Upgrade for more.`;
    return NextResponse.json({ error: msg }, { status: 403 });
  }

  const granted = reserved.granted;

  // Releases whatever of the reservation wasn't actually used. Always
  // awaited before we return so usage numbers are correct by the time the
  // response reaches the client (dashboard reads happen right after).
  async function release(amount: number) {
    if (amount <= 0) return;
    const { error } = await admin.rpc("release_listing_usage", {
      p_user_id: userId,
      p_release: amount,
      p_daily_tracking: true,
    });
    if (error) reportError("release_listing_usage failed", error);
  }

  const apiUrl = process.env.PYTHON_API_URL;
  if (!apiUrl) {
    await release(granted);
    return NextResponse.json(
      { error: "Backend not configured. Set PYTHON_API_URL to your ListJet API service (see DEPLOY.md)." },
      { status: 503 }
    );
  }

  body.max_items = granted;
  if (itemIds.length > 0) {
    // Cap the batch to what was actually granted (partial quota near a
    // limit) — the trailing item numbers simply aren't attempted rather
    // than the whole request failing.
    body.item_ids = itemIds.slice(0, granted);
  }
  // The Python API scopes its "already seen" dedupe registry by this id —
  // as of multi-store, it's the STORE's id (not the user's), so dedupe and
  // the single-flight concurrency guard are isolated per store instead of
  // per customer. Ownership was already verified above via resolveOwnedStore.
  body.account_id = store.id;

  // Category-mapping rules the seller has saved for this store — resolved
  // server-side (not trusted from the client) same as the store itself.
  const { data: categoryRules } = await admin
    .from("store_category_rules")
    .select("keyword, category_id")
    .eq("store_id", store.id);
  if (categoryRules && categoryRules.length > 0) {
    body.category_map = Object.fromEntries(categoryRules.map((r) => [r.keyword, r.category_id]));
  }

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/generate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.PYTHON_API_KEY ?? "",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(290_000),
    });

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      await release(granted); // nothing was generated — give the whole reservation back
      const msg = (data as { detail?: string }).detail || `Backend error (${upstream.status})`;
      return NextResponse.json({ ...data, message: msg, error: msg, quota_status: "unknown" }, { status: upstream.status });
    }

    // ── 3. Reconcile: give back whatever was reserved but not produced ──
    const rows = typeof data.rows === "number" ? data.rows : 0;
    await release(Math.max(0, granted - rows));

    return NextResponse.json(data);
  } catch (e) {
    await release(granted); // request never completed — nothing was generated
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      {
        error: timeout
          ? "Generation timed out — try a smaller max items."
          : "Could not reach the ListJet backend. Check PYTHON_API_URL.",
      },
      { status: timeout ? 504 : 502 }
    );
  }
}
