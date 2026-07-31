import { NextRequest, NextResponse, after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PLAN_LIMITS, PLAN_DAILY_LIMITS, type PlanId } from "@/lib/plans";
import { resolveOwnedStore } from "@/lib/stores-server";
import { reportError } from "@/lib/observability";

export const maxDuration = 300;

/*
 * /api/process-listings/stream
 * -----------------------------
 * Streaming counterpart to /api/process-listings: same auth + atomic quota
 * reservation, but proxies the Python backend's Server-Sent Events stream
 * straight through to the browser instead of blocking for the whole run.
 * This is what powers the live processing pipeline UI — stage-by-stage
 * progress, per-item status, and the final result — instead of a single
 * "please wait" spinner.
 *
 * Quota reconciliation happens by watching the stream fly past: we peek at
 * each SSE event as it's forwarded, and release the unused portion of the
 * reservation the moment we see the terminal "result" or "error" event
 * (same logic /api/process-listings uses after its blocking call returns).
 */

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  rec.n += 1;
  return rec.n > 4;
}

type ReserveResult = {
  granted: number;
  monthly_used: number;
  monthly_remaining: number;
  daily_used: number;
  daily_remaining: number | null;
};

function sseError(message: string): Uint8Array {
  return new TextEncoder().encode(
    `data: ${JSON.stringify({ type: "error", message })}\n\n`
  );
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (limited(ip)) {
    return NextResponse.json(
      { error: "Too many generations at once — wait a minute and retry." },
      { status: 429 }
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in to generate listings." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }
  const userId = authData.user.id;

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, store_limit")
    .eq("id", userId)
    .single();

  if (userError || !userRow) {
    return NextResponse.json({ error: "Could not load your account. Try refreshing the page." }, { status: 500 });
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
  // Quota scales with how many stores the account is entitled to — see the
  // matching comment in /api/process-listings/route.ts.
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

  const { data: reserveRows, error: reserveError } = await admin.rpc("reserve_listing_usage", {
    p_user_id: userId,
    p_requested: requestedMax,
    p_monthly_limit: limit,
    p_daily_limit: dailyLimit,
    p_daily_tracking: true,
  });

  if (reserveError) {
    reportError("reserve_listing_usage failed", reserveError);
    return NextResponse.json({ error: "Could not check your usage quota. Please try again in a moment." }, { status: 503 });
  }

  const reserved = (Array.isArray(reserveRows) ? reserveRows[0] : reserveRows) as ReserveResult | undefined;
  if (!reserved) {
    return NextResponse.json({ error: "Could not check your usage quota. Please try again in a moment." }, { status: 503 });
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

  async function release(amount: number) {
    if (amount <= 0) return;
    const { error } = await admin.rpc("release_listing_usage", {
      p_user_id: userId,
      p_release: amount,
      p_daily_tracking: true,
    });
    if (error) reportError("release_listing_usage failed", error);
  }

  /**
   * Durable release for anything that happens INSIDE the streaming
   * lifecycle. Awaiting directly from pull() works while the stream is
   * still open, but the moments we most need a refund (backend died,
   * stream ended early, client vanished) are exactly the moments the
   * response is ending — and on Vercel the function can be frozen as soon
   * as it does. after() keeps the runtime alive until the RPC lands, so a
   * refund can't be lost to a freeze. Pre-stream failures still await
   * normally: no response has started, so there's nothing to race.
   */
  function releaseDurably(amount: number) {
    if (amount <= 0) return;
    after(async () => {
      await release(amount);
    });
  }

  /**
   * Durable release for anything that happens INSIDE the streaming
   * lifecycle. Awaiting directly from pull() works while the stream is
   * still open, but the moments we most need a refund (backend died,
   * stream ended early, client vanished) are exactly the moments the
   * response is ending — and on Vercel the function can be frozen as soon
   * as it does. after() keeps the runtime alive until the RPC lands, so a
   * refund can't be lost to a freeze. Pre-stream failures still await
   * normally: no response has started, so there's nothing to race.
   */
  function releaseDurably(amount: number) {
    if (amount <= 0) return;
    after(async () => {
      await release(amount);
    });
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
    body.item_ids = itemIds.slice(0, granted);
  }
  // As of multi-store, this is the STORE's id (not the user's) — see the
  // matching comment in /api/process-listings/route.ts. Ownership was
  // already verified above via resolveOwnedStore.
  body.account_id = store.id;

  // Category-mapping rules the seller has saved for this store — see the
  // matching comment in /api/process-listings/route.ts.
  const { data: categoryRules } = await admin
    .from("store_category_rules")
    .select("keyword, category_id")
    .eq("store_id", store.id);
  if (categoryRules && categoryRules.length > 0) {
    body.category_map = Object.fromEntries(categoryRules.map((r) => [r.keyword, r.category_id]));
  }

  let upstream: Response;
  try {
    upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/generate/stream`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.PYTHON_API_KEY ?? "",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(290_000),
    });
  } catch {
    await release(granted);
    return NextResponse.json(
      { error: "Could not reach the ListJet backend. Check PYTHON_API_URL." },
      { status: 502 }
    );
  }

  if (!upstream.ok || !upstream.body) {
    await release(granted);
    const data = await upstream.json().catch(() => ({}));
    const msg = (data as { detail?: string }).detail || `Backend error (${upstream.status})`;
    return NextResponse.json({ error: msg }, { status: upstream.status || 502 });
  }

  const reader = upstream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let settled = false;

  const stream = new ReadableStream<Uint8Array>({
    async pull(controller) {
      let value: Uint8Array | undefined;
      let done = false;
      try {
        ({ done, value } = await reader.read());
      } catch {
        if (!settled) {
          settled = true;
          releaseDurably(granted);
        }
        controller.enqueue(sseError("Connection to the backend was lost. Your quota has been refunded — please retry."));
        controller.close();
        return;
      }

      if (done) {
        if (!settled) {
          // Stream ended without a terminal event we recognised — treat as
          // nothing generated so the customer isn't charged for it.
          settled = true;
          releaseDurably(granted);
        }
        controller.close();
        return;
      }

      if (value) controller.enqueue(value);
      buffer += decoder.decode(value, { stream: true });

      let idx: number;
      while ((idx = buffer.indexOf("\n\n")) !== -1) {
        const chunk = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);
        const line = chunk.split("\n").find((l) => l.startsWith("data: "));
        if (!line) continue;
        try {
          const evt = JSON.parse(line.slice(6));
          if (evt.type === "result" && !settled) {
            settled = true;
            const rows = typeof evt.data?.rows === "number" ? evt.data.rows : 0;
            releaseDurably(Math.max(0, granted - rows));
          } else if (evt.type === "error" && !settled) {
            settled = true;
            releaseDurably(granted);
          }
        } catch {
          // not a JSON payload we understand — forward it, don't reconcile on it
        }
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
      if (!settled) {
        settled = true;
        // The customer closed the tab / navigated away mid-run. This was
        // previously fire-and-forget, which is the single worst place for
        // it: the callback runs as the response tears down, and Vercel can
        // freeze the function the moment it ends — killing the promise
        // mid-flight and permanently eating quota the customer got no
        // listings for. See releaseDurably().
        releaseDurably(granted);
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
