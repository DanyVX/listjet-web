import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { reportError } from "@/lib/observability";

/**
 * POST /api/cancel-subscription
 *
 * Cancels the logged-in user's Paddle subscription at the end of the
 * current billing period (they keep access they've already paid for —
 * matches the promise made in /refund-policy). The Paddle webhook will
 * fire subscription.canceled when it actually takes effect and flip
 * `plan` to "none" at that point; we don't flip it here to avoid two
 * sources of truth racing each other.
 *
 * Env vars required:
 *   PADDLE_API_KEY  — Paddle dashboard → Developer tools → Authentication.
 *                     Needs the "Subscription (Write)" permission.
 *   NEXT_PUBLIC_PADDLE_ENV — "production" or "sandbox", selects the
 *                     matching Paddle API host.
 */

const PADDLE_API_KEY = process.env.PADDLE_API_KEY ?? "";
const PADDLE_API_HOST =
  process.env.NEXT_PUBLIC_PADDLE_ENV === "production"
    ? "https://api.paddle.com"
    : "https://sandbox-api.paddle.com";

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

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, stripe_subscription_id")
    .eq("id", authData.user.id)
    .single();

  if (userError || !userRow) {
    return NextResponse.json({ error: "Could not load your account." }, { status: 500 });
  }

  const subscriptionId = userRow.stripe_subscription_id as string | null;
  if (userRow.plan === "none" || !subscriptionId) {
    return NextResponse.json({ error: "You don't have an active subscription to cancel." }, { status: 400 });
  }

  if (!PADDLE_API_KEY) {
    return NextResponse.json(
      { error: "Cancellation isn't configured yet. Contact support to cancel your plan." },
      { status: 503 }
    );
  }

  try {
    const res = await fetch(`${PADDLE_API_HOST}/subscriptions/${subscriptionId}/cancel`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PADDLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      // Default effective_from (next_billing_period) keeps access through
      // what's already been paid for — do not pass "immediately" here.
      body: JSON.stringify({}),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      reportError("Paddle cancel failed", { status: res.status, data });
      return NextResponse.json(
        { error: "Couldn't cancel your subscription. Please try again or contact support." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      status: "scheduled",
      message: "Your subscription will cancel at the end of your current billing period.",
    });
  } catch {
    return NextResponse.json(
      { error: "Couldn't reach Paddle. Please try again in a moment." },
      { status: 502 }
    );
  }
}
