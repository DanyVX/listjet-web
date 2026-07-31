import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PADDLE_API_HOST, PADDLE_PRICE_IDS } from "@/lib/paddle";
import type { PlanId } from "@/lib/plans";
import { reportError } from "@/lib/observability";

/*
 * /api/update-store-quantity
 * ---------------------------
 * Lets an already-subscribed customer change how many stores their
 * subscription includes without going through Paddle Checkout again —
 * updates the existing subscription's line-item quantity via Paddle's
 * REST API. The webhook (subscription.updated) is what actually writes
 * the new store_limit onto `users`; this route just triggers that Paddle
 * update and returns a friendly error if Paddle rejects it.
 *
 * Env vars required:
 *   PADDLE_API_KEY  — same key used by /api/cancel-subscription, needs
 *                     the "Subscription (Write)" permission.
 */

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in to manage your subscription." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }

  let body: { store_count?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const storeCount = Number(body.store_count);
  if (!Number.isFinite(storeCount) || storeCount < 1 || storeCount > 500) {
    return NextResponse.json({ error: "Enter a valid number of stores (1 or more)." }, { status: 400 });
  }

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, stripe_subscription_id")
    .eq("id", authData.user.id)
    .single();

  if (userError || !userRow) {
    return NextResponse.json({ error: "Could not load your account." }, { status: 500 });
  }

  const plan = userRow.plan as PlanId;
  const subscriptionId = userRow.stripe_subscription_id as string | null;
  if (plan === "none" || !subscriptionId) {
    return NextResponse.json(
      { error: "You don't have an active subscription yet — choose a plan below first." },
      { status: 400 }
    );
  }

  const priceId = PADDLE_PRICE_IDS[plan as Exclude<PlanId, "none">];
  const PADDLE_API_KEY = process.env.PADDLE_API_KEY ?? "";
  if (!PADDLE_API_KEY || !priceId) {
    return NextResponse.json(
      { error: "Store-count changes aren't configured yet. Contact support." },
      { status: 503 }
    );
  }

  try {
    const res = await fetch(`${PADDLE_API_HOST}/subscriptions/${subscriptionId}`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${PADDLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        items: [{ price_id: priceId, quantity: Math.floor(storeCount) }],
        proration_billing_mode: "prorated_immediately",
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      reportError("Paddle subscription update failed", { status: res.status, data });
      return NextResponse.json(
        { error: "Couldn't update your store count. Please try again or contact support." },
        { status: 502 }
      );
    }
    return NextResponse.json({
      status: "updated",
      message: "Store count updated — it'll be reflected on your account within a few seconds.",
    });
  } catch {
    return NextResponse.json({ error: "Couldn't reach Paddle. Please try again in a moment." }, { status: 502 });
  }
}
