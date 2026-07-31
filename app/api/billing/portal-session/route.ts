import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PADDLE_API_HOST } from "@/lib/paddle";
import { reportError } from "@/lib/observability";

/**
 * POST /api/billing/portal-session
 *
 * Generates a Paddle-hosted "customer portal" session for the logged-in
 * user and returns the URL to send them to for managing their payment
 * method. Paddle Billing does not expose a standalone "update card" API —
 * card changes only happen inside Paddle's own hosted UI, reached through
 * a short-lived portal session URL:
 *
 *   POST https://api.paddle.com/customers/{customer_id}/portal-sessions
 *
 * (Verify this path against Paddle's current docs before relying on it —
 * Developer tools → API reference → Customer portal sessions. Endpoint
 * names have shifted before as Paddle Billing has matured.)
 *
 * When we pass `subscription_ids`, Paddle returns both a general overview
 * link (`urls.general.overview`) and a subscription-specific deep link
 * that opens straight into the "update payment method" screen
 * (`urls.subscriptions[].update_payment_method`, per Paddle's docs at the
 * time this was written). We prefer the deep link and fall back to the
 * overview if the shape ever changes.
 *
 * Env vars required:
 *   PADDLE_API_KEY — Paddle dashboard → Developer tools → Authentication.
 *                    The key already used by /api/cancel-subscription only
 *                    needs "Subscription (Write)". Reading customers here
 *                    additionally needs "Customer (Read)" — add that scope
 *                    to the existing key (or its replacement) or this route
 *                    will get a 403 from Paddle even though the key exists.
 */

const PADDLE_API_KEY = process.env.PADDLE_API_KEY ?? "";

export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in to manage your payment method." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("plan, stripe_customer_id, stripe_subscription_id")
    .eq("id", authData.user.id)
    .single();

  if (userError || !userRow) {
    return NextResponse.json({ error: "Could not load your account." }, { status: 500 });
  }

  const customerId = userRow.stripe_customer_id as string | null;
  if (userRow.plan === "none" || !customerId) {
    return NextResponse.json(
      { error: "You don't have a billing profile yet — subscribe to a plan first." },
      { status: 400 }
    );
  }

  if (!PADDLE_API_KEY) {
    return NextResponse.json(
      {
        error:
          "Payment-method management isn't configured yet. Contact support if you need to update your card.",
      },
      { status: 503 }
    );
  }

  const subscriptionId = userRow.stripe_subscription_id as string | null;

  try {
    const res = await fetch(`${PADDLE_API_HOST}/customers/${customerId}/portal-sessions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${PADDLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(subscriptionId ? { subscription_ids: [subscriptionId] } : {}),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      reportError("Paddle portal-session failed", { status: res.status, data });
      return NextResponse.json(
        { error: "Couldn't open the payment portal. Please try again or contact support." },
        { status: 502 }
      );
    }

    type PortalResponse = {
      data?: {
        urls?: {
          general?: { overview?: string };
          subscriptions?: { id?: string; update_payment_method?: string }[];
        };
      };
    };
    const payload = data as PortalResponse;
    const subLink = payload.data?.urls?.subscriptions?.find((s) => s.id === subscriptionId)
      ?.update_payment_method;
    const url = subLink || payload.data?.urls?.general?.overview;

    if (!url) {
      reportError("Paddle portal-session response missing a usable URL", data);
      return NextResponse.json(
        { error: "Couldn't open the payment portal. Please try again or contact support." },
        { status: 502 }
      );
    }

    return NextResponse.json({ url });
  } catch {
    return NextResponse.json(
      { error: "Couldn't reach Paddle. Please try again in a moment." },
      { status: 502 }
    );
  }
}
