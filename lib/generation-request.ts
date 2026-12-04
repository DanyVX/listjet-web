import { NextRequest, NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/lib/supabase";
import { PLAN_LIMITS, PLAN_DAILY_LIMITS, type PlanId } from "@/lib/plans";
import { resolveOwnedStore, type OwnedStore } from "@/lib/stores-server";
import { reportError } from "@/lib/observability";

/**
 * Shared front half of every generation entry point.
 *
 * /api/process-listings, /api/process-listings/stream and /api/jobs all
 * need the identical sequence — authenticate, load the plan, gate free
 * accounts, resolve+own the store, validate item ids, reserve quota
 * atomically — and they differ only in what they do AFTER that. It used to
 * be copy-pasted between the two older routes, which is how they drifted
 * (the email-confirmation gate had to be added twice, by hand, in the same
 * commit). Adding a third copy for jobs would have made that worse.
 *
 * Quota is reserved HERE, synchronously, even for the async job path. If
 * reservation were deferred to the worker, a user could queue ten jobs that
 * each assume the full remaining allowance and blow far past their plan.
 */

/** Hard ceiling on item numbers per run. Raised from 200 once the job
 *  architecture removed the request-timeout ceiling that made large runs
 *  unsafe — see supabase-migration-generation-jobs.sql. Kept in sync with
 *  the Pydantic `item_ids` max_length in listjet-api/server.py. */
export const MAX_ITEMS_PER_RUN = 500;

export type ReserveResult = {
  granted: number;
  monthly_used: number;
  monthly_remaining: number;
  daily_used: number;
  daily_remaining: number | null;
};

export type PreparedGeneration = {
  admin: SupabaseClient;
  userId: string;
  plan: PlanId;
  store: OwnedStore;
  body: Record<string, unknown>;
  itemIds: string[];
  granted: number;
  limit: number;
  dailyLimit: number;
  /** Release quota back. Safe to call with <= 0 (no-op). */
  release: (amount: number) => Promise<boolean>;
};

/**
 * Runs everything up to and including the quota reservation.
 *
 * Returns either `{ error: NextResponse }` — which the caller should return
 * as-is — or the prepared context. On the error path nothing has been
 * reserved, so the caller has nothing to clean up.
 */
export async function prepareGeneration(
  req: NextRequest
): Promise<{ error: NextResponse } | PreparedGeneration> {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return {
      error: NextResponse.json({ error: "Please log in to generate listings." }, { status: 401 }),
    };
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return {
      error: NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 }),
    };
  }
  const userId = authData.user.id;

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, store_limit")
    .eq("id", userId)
    .single();

  if (userError || !userRow) {
    return {
      error: NextResponse.json(
        { error: "Could not load your account. Try refreshing the page." },
        { status: 500 }
      ),
    };
  }

  const plan = (userRow.plan as PlanId) in PLAN_LIMITS ? (userRow.plan as PlanId) : "none";

  // Free accounts spend from the eBay API keyset quota that every customer
  // shares, so a throwaway signup can drain the pool paying customers rely
  // on. Requiring a confirmed email raises the cost of churning out fake
  // accounts. Paid users are exempt: they've already put a real card
  // through Paddle, which is far stronger proof than an email round-trip.
  if (plan === "none" && !authData.user.email_confirmed_at) {
    return {
      error: NextResponse.json(
        { error: "Please confirm your email address first — check your inbox for the confirmation link." },
        { status: 403 }
      ),
    };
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
    return { error: NextResponse.json({ error: "Invalid request body." }, { status: 400 }) };
  }

  const storeResolution = await resolveOwnedStore(admin, userId, body.store_id);
  if ("error" in storeResolution) return { error: storeResolution.error };
  const { store } = storeResolution;

  // Direct-listing mode: the user supplies exact eBay item numbers instead
  // of a supplier+keyword search. Quota is reserved per item number.
  const itemIds = Array.isArray(body.item_ids)
    ? [...new Set(body.item_ids.map((v) => String(v).trim()).filter((v) => /^\d{9,19}$/.test(v)))]
    : [];
  if (Array.isArray(body.item_ids) && body.item_ids.length > 0 && itemIds.length === 0) {
    return {
      error: NextResponse.json(
        { error: "None of those look like eBay item numbers — they're the 9-19 digit numbers in a listing's URL." },
        { status: 400 }
      ),
    };
  }
  if (itemIds.length > MAX_ITEMS_PER_RUN) {
    return {
      error: NextResponse.json(
        { error: `Up to ${MAX_ITEMS_PER_RUN} item numbers per run — split larger batches into multiple runs.` },
        { status: 400 }
      ),
    };
  }

  const requestedMax =
    itemIds.length > 0
      ? itemIds.length
      : typeof body.max_items === "number" && body.max_items > 0
      ? Math.floor(body.max_items)
      : 25;

  async function release(amount: number) {
    if (amount <= 0) return true;
    try {
      const { error } = await admin.rpc("release_listing_usage", {
        p_user_id: userId,
        p_release: amount,
        p_daily_tracking: true,
      });
      if (error) { reportError("release_listing_usage failed", error, { userId, amount }); return false; }
      return true;
    } catch (error) {
      reportError("release_listing_usage failed", error, { userId, amount });
      return false;
    }
  }

  const { data: reserveRows, error: reserveError } = await admin.rpc("reserve_listing_usage", {
    p_user_id: userId,
    p_requested: requestedMax,
    p_monthly_limit: limit,
    p_daily_limit: dailyLimit,
    p_daily_tracking: true,
  });

  if (reserveError) {
    reportError("reserve_listing_usage failed", reserveError, { userId, requestedMax });
    return {
      error: NextResponse.json(
        { error: "Could not check your usage quota. Please try again in a moment." },
        { status: 503 }
      ),
    };
  }

  const reserved = (Array.isArray(reserveRows) ? reserveRows[0] : reserveRows) as
    | ReserveResult
    | undefined;
  if (!reserved) {
    return {
      error: NextResponse.json(
        { error: "Could not check your usage quota. Please try again in a moment." },
        { status: 503 }
      ),
    };
  }

  if (reserved.granted <= 0) {
    const dailyBound = reserved.daily_remaining !== null && reserved.daily_remaining <= 0;
    const msg = dailyBound
      ? `You've hit your plan's daily limit of ${dailyLimit.toLocaleString()} listings. It resets at midnight UTC — or upgrade for a higher daily cap.`
      : plan === "none"
      ? `You've used all ${limit.toLocaleString()} free listings this month. Upgrade to keep generating.`
      : `You've used all ${limit.toLocaleString()} listings included in your plan this month. Upgrade for more.`;
    return { error: NextResponse.json({ error: msg }, { status: 403 }) };
  }

  return {
    admin,
    userId,
    plan,
    store,
    body,
    itemIds,
    granted: reserved.granted,
    limit,
    dailyLimit,
    release,
  };
}

/**
 * Build the payload sent to the Python service (and, for jobs, persisted and
 * replayed later).
 *
 * Rebuilt field by field rather than forwarding the client's body: the job
 * row is trusted by the worker at claim time, so anything a client could
 * smuggle in here would be executed later with no request context to
 * validate it against. store_id in particular is replaced with the
 * server-resolved store — ownership was verified during preparation, and
 * re-reading it from the client body would undo that check.
 */
export async function buildPipelinePayload(
  prepared: PreparedGeneration
): Promise<Record<string, unknown>> {
  const { admin, body, itemIds, granted, store } = prepared;
  const payload: Record<string, unknown> = { ...body };

  payload.max_items = granted;
  if (itemIds.length > 0) {
    // Cap the batch to what was actually granted (partial quota near a
    // limit) — the trailing item numbers simply aren't attempted rather
    // than the whole request failing.
    payload.item_ids = itemIds.slice(0, granted);
  }
  // The Python API scopes its dedupe registry and single-flight guard by
  // this id — it's the STORE's id, not the user's, so both are isolated per
  // store. Ownership was verified in prepareGeneration.
  payload.account_id = store.id;

  const { data: categoryRules } = await admin
    .from("store_category_rules")
    .select("keyword, category_id")
    .eq("store_id", store.id);
  if (categoryRules && categoryRules.length > 0) {
    payload.category_map = Object.fromEntries(categoryRules.map((r) => [r.keyword, r.category_id]));
  }

  return payload;
}
