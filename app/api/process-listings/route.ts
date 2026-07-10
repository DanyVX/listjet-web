import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PLAN_LIMITS, PLAN_DAILY_LIMITS, type PlanId } from "@/lib/plans";

export const maxDuration = 300; // allow long generations (Vercel Pro; hobby caps lower)

/*
 * /api/process-listings
 * ----------------------
 * Proxies generation requests to the ListJet Python API (server.py).
 * Requires a logged-in user with remaining monthly AND daily quota.
 * Accounts without a paid subscription get the Free tier allowance.
 *
 * Env vars:
 *   PYTHON_API_URL  e.g. https://listjet-api.onrender.com   (required in prod)
 *   PYTHON_API_KEY  must match LISTJET_API_KEY on the Python service
 */

// modest per-instance rate limit (kept as a secondary safety net)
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

  // Daily-usage columns arrive via supabase-migration-daily-usage.sql.
  // If that migration hasn't been applied yet, fall back to monthly-only
  // enforcement instead of failing every generation.
  let dailyTracking = true;
  let { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, listings_used_this_month, usage_reset_at, listings_used_today, daily_usage_reset_at")
    .eq("id", authData.user.id)
    .single();

  if (userError?.code === "42703") {
    dailyTracking = false;
    ({ data: userRow, error: userError } = await admin
      .from("users")
      .select("plan, listings_used_this_month, usage_reset_at")
      .eq("id", authData.user.id)
      .single());
  }

  if (userError || !userRow) {
    return NextResponse.json(
      { error: "Could not load your account. Try refreshing the page." },
      { status: 500 }
    );
  }

  // ── 2. Reset monthly usage if the reset date has passed ──
  let used = userRow.listings_used_this_month as number;
  const resetAt = new Date(userRow.usage_reset_at as string);
  if (resetAt.getTime() <= Date.now()) {
    used = 0;
    const nextReset = new Date();
    nextReset.setMonth(nextReset.getMonth() + 1);
    await admin
      .from("users")
      .update({ listings_used_this_month: 0, usage_reset_at: nextReset.toISOString() })
      .eq("id", authData.user.id);
  }

  // ── 2b. Reset daily usage if the daily reset time has passed ──
  let usedToday = 0;
  if (dailyTracking) {
    usedToday = (userRow.listings_used_today as number) ?? 0;
    const dailyResetAt = new Date((userRow.daily_usage_reset_at as string) ?? 0);
    if (dailyResetAt.getTime() <= Date.now()) {
      usedToday = 0;
      const nextDailyReset = new Date();
      nextDailyReset.setUTCHours(24, 0, 0, 0); // next UTC midnight
      await admin
        .from("users")
        .update({ listings_used_today: 0, daily_usage_reset_at: nextDailyReset.toISOString() })
        .eq("id", authData.user.id);
    }
  }

  // ── 3. Check remaining quota (every account has at least the Free tier) ──
  const plan = (userRow.plan as PlanId) in PLAN_LIMITS ? (userRow.plan as PlanId) : "none";
  const limit = PLAN_LIMITS[plan];
  const dailyLimit = PLAN_DAILY_LIMITS[plan];

  const remaining = limit - used;
  if (remaining <= 0) {
    return NextResponse.json(
      {
        error:
          plan === "none"
            ? `You've used all ${limit.toLocaleString()} free listings this month. Upgrade to keep generating.`
            : `You've used all ${limit.toLocaleString()} listings included in your plan this month. Upgrade for more.`,
      },
      { status: 403 }
    );
  }

  const remainingToday = dailyTracking ? dailyLimit - usedToday : Number.POSITIVE_INFINITY;
  if (remainingToday <= 0) {
    return NextResponse.json(
      {
        error: `You've hit your plan's daily limit of ${dailyLimit.toLocaleString()} listings. It resets at midnight UTC — or upgrade for a higher daily cap.`,
      },
      { status: 403 }
    );
  }

  const apiUrl = process.env.PYTHON_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Backend not configured. Set PYTHON_API_URL to your ListJet API service (see DEPLOY.md)." },
      { status: 503 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  // Cap the request to whatever the user has left this month AND today
  const requestedMax = typeof body.max_items === "number" ? body.max_items : 25;
  body.max_items = Math.min(requestedMax, remaining, remainingToday);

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
      const msg = (data as { detail?: string }).detail || `Backend error (${upstream.status})`;
      return NextResponse.json({ error: msg }, { status: upstream.status });
    }

    // ── 4. Record usage based on what was actually generated ──
    const rows = typeof data.rows === "number" ? data.rows : 0;
    if (rows > 0) {
      await admin
        .from("users")
        .update({
          listings_used_this_month: used + rows,
          ...(dailyTracking ? { listings_used_today: usedToday + rows } : {}),
        })
        .eq("id", authData.user.id);
    }

    return NextResponse.json(data);
  } catch (e) {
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
