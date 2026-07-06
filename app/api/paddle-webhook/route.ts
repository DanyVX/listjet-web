import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { planFromPriceId } from "@/lib/paddle";

/**
 * Paddle Billing webhook endpoint.
 *
 * Configure in Paddle dashboard → Developer tools → Notifications:
 *   URL:    https://YOUR-DOMAIN/api/paddle-webhook
 *   Events: subscription.activated, subscription.updated, subscription.canceled
 *
 * Set PADDLE_WEBHOOK_SECRET in .env.local (from the notification settings page).
 *
 * We pass the Supabase user id as customData.userId when opening checkout,
 * so every event can be traced back to exactly one ListJet user.
 */

const WEBHOOK_SECRET = process.env.PADDLE_WEBHOOK_SECRET ?? "";

function verifyPaddleSignature(rawBody: string, signatureHeader: string | null): boolean {
  if (!WEBHOOK_SECRET || !signatureHeader) return false;

  // Header format: "ts=1671552777;h1=abc123..."
  const parts = Object.fromEntries(
    signatureHeader.split(";").map((kv) => kv.split("=") as [string, string])
  );
  const ts = parts["ts"];
  const h1 = parts["h1"];
  if (!ts || !h1) return false;

  // Reject events older than 15 minutes (replay protection)
  const age = Math.abs(Date.now() / 1000 - parseInt(ts, 10));
  if (Number.isNaN(age) || age > 900) return false;

  const payload = `${ts}:${rawBody}`;
  const expected = crypto.createHmac("sha256", WEBHOOK_SECRET).update(payload).digest("hex");

  try {
    return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(h1, "hex"));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("paddle-signature");

  if (!verifyPaddleSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: {
    event_type?: string;
    data?: {
      id?: string;
      status?: string;
      customer_id?: string;
      custom_data?: { userId?: string } | null;
      items?: { price?: { id?: string } }[];
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const type = event.event_type ?? "";
  const data = event.data ?? {};
  const userId = data.custom_data?.userId;

  // Only handle subscription lifecycle events
  if (!type.startsWith("subscription.")) {
    return NextResponse.json({ received: true });
  }

  if (!userId) {
    // Can't attribute this event to a user — acknowledge so Paddle stops retrying,
    // but log it for manual review.
    console.error("Paddle webhook without customData.userId", { type, subId: data.id });
    return NextResponse.json({ received: true });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  if (type === "subscription.activated" || type === "subscription.updated") {
    const priceId = data.items?.[0]?.price?.id ?? "";
    const plan = planFromPriceId(priceId);
    const status = data.status ?? "";

    if (status === "active" && plan) {
      const { error } = await supabase
        .from("users")
        .update({
          plan,
          stripe_customer_id: data.customer_id ?? null,
          stripe_subscription_id: data.id ?? null,
          stripe_subscription_status: status,
        })
        .eq("id", userId);
      if (error) {
        console.error("Supabase update failed", error);
        return NextResponse.json({ error: "DB update failed" }, { status: 500 });
      }
    } else if (["paused", "past_due", "canceled"].includes(status)) {
      await supabase
        .from("users")
        .update({ plan: "none", stripe_subscription_status: status })
        .eq("id", userId);
    }
  }

  if (type === "subscription.canceled") {
    await supabase
      .from("users")
      .update({ plan: "none", stripe_subscription_status: "canceled" })
      .eq("id", userId);
  }

  return NextResponse.json({ received: true });
}
