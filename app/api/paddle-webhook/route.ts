import { NextRequest, NextResponse, after } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";
import { planFromPriceId } from "@/lib/paddle";
import { reportError } from "@/lib/observability";
import { PLAN_INFO, PLAN_LIMITS } from "@/lib/plans";
import {
  sendUpgradeEmail,
  sendPaymentFailedEmail,
  sendCanceledEmail,
} from "@/lib/email";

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
 *
 * Idempotency: Paddle guarantees at-least-once delivery and retries on
 * timeout, so the same event_id can arrive more than once. We record every
 * processed event_id in `paddle_processed_events` and skip repeats.
 *
 * This endpoint is the SINGLE source of truth for users.plan and
 * users.store_limit — no client-facing route ever writes those columns.
 *
 * ⚠️ The stripe_* column names are historical. ListJet has never used
 * Stripe — the schema was written before Paddle was chosen and the names
 * were never migrated. They hold PADDLE values:
 *   stripe_customer_id         → Paddle customer id      (ctm_…)
 *   stripe_subscription_id     → Paddle subscription id  (sub_…)
 *   stripe_subscription_status → Paddle subscription status
 * Renaming them is a breaking migration across several routes for zero
 * functional gain, so they stay — but nothing here talks to Stripe.
 *
 * Subscription status → entitlement:
 *   active              → grant the mapped plan + purchased store count
 *   past_due / paused   → KEEP the plan, record the status only. past_due is
 *                         one failed charge that Paddle retries over the
 *                         following days and usually recovers; revoking
 *                         access instantly punishes a customer for a card
 *                         blip. The billing page warns them instead.
 *   canceled            → downgrade to Free (plan "none", store_limit 1)
 *
 * An `active` event whose price ID maps to no plan returns 500 on purpose
 * so Paddle retries — see the comment at that branch.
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
    event_id?: string;
    event_type?: string;
    data?: {
      id?: string;
      status?: string;
      customer_id?: string;
      custom_data?: { userId?: string } | null;
      items?: { price?: { id?: string }; quantity?: number }[];
    };
  };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const eventId = event.event_id ?? "";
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
    reportError("Paddle webhook without customData.userId", { type, subId: data.id });
    return NextResponse.json({ received: true });
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  // ── Idempotency guard ──
  // Insert the event_id first; if it already exists, we've seen this event
  // before (a Paddle retry) and should not apply it twice.
  if (eventId) {
    const { error: dupeError } = await supabase
      .from("paddle_processed_events")
      .insert({ event_id: eventId, event_type: type });
    if (dupeError) {
      // Unique violation (Postgres code 23505) means we've already
      // processed this event_id — expected on a retry, not a real error.
      if (dupeError.code === "23505") {
        return NextResponse.json({ received: true, duplicate: true });
      }
      reportError("Failed to record Paddle event id", dupeError);
      // Fall through and process anyway rather than dropping a real event
      // over a logging failure.
    }
  } else {
    reportError("Paddle webhook missing event_id — cannot dedupe", { type, subId: data.id });
  }

  /*
   * Lifecycle email, fired via after() so it runs once the 200 is already
   * on its way back to Paddle. This is the money path: a slow or failing
   * mail provider must never turn a successful entitlement update into a
   * webhook timeout, which Paddle would retry and (thanks to the
   * idempotency guard above) silently drop.
   *
   * Looks the address up from auth rather than trusting the event, since
   * Paddle's customer email and the ListJet account email can differ.
   */
  function notify(uid: string, sendFn: (email: string) => Promise<boolean>) {
    after(async () => {
      try {
        const { data: authUser } = await supabase.auth.admin.getUserById(uid);
        const email = authUser?.user?.email;
        if (email) await sendFn(email);
      } catch (err) {
        reportError("lifecycle email failed", err, { userId: uid });
      }
    });
  }

  // Snapshot before any update: every email below is sent on a TRANSITION,
  // not on a state. subscription.updated fires for unrelated changes (card
  // swap, quantity change) and arrives with status 'active' each time —
  // without this, every one of those would re-send the upgrade email.
  const { data: previous } = await supabase
    .from("users")
    .select("plan, stripe_subscription_status")
    .eq("id", userId)
    .single();
  const previousPlan = previous?.plan ?? "none";
  const previousStatus = previous?.stripe_subscription_status ?? null;

  if (type === "subscription.activated" || type === "subscription.updated") {
    const priceId = data.items?.[0]?.price?.id ?? "";
    const plan = planFromPriceId(priceId);
    const status = data.status ?? "";
    // The store count purchased rides as the line item's quantity — see
    // lib/usePaddle.ts. Defaults to 1 if Paddle omits it (shouldn't happen,
    // but every existing customer already effectively has exactly 1 store).
    const rawQuantity = data.items?.[0]?.quantity;
    const storeLimit = typeof rawQuantity === "number" && rawQuantity >= 1 ? Math.floor(rawQuantity) : 1;

    // An active subscription we can't map to a plan is the worst failure
    // mode in the whole system: the customer's card was charged and they
    // get nothing, silently. It happens when NEXT_PUBLIC_PADDLE_PRICE_*
    // holds a sandbox price ID in production (or a typo), so the incoming
    // pri_… matches none of them. Previously this fell through to a 200
    // and vanished. Now it's loud and it returns 500 so Paddle keeps
    // retrying — which buys time to fix the env var and have the retry
    // land the entitlement without any manual repair.
    if (status === "active" && !plan) {
      reportError(
        "Paddle webhook: ACTIVE subscription with unrecognised price ID — customer paid but got no plan. " +
        "Check NEXT_PUBLIC_PADDLE_PRICE_STARTER/_PROFESSIONAL/_BUSINESS match this Paddle environment.",
        new Error("Unrecognised Paddle price ID on active subscription"),
        {
          eventId,
          eventType: type,
          userId,
          priceId: priceId || "(missing — data.items was empty)",
          subscriptionId: data.id ?? null,
          itemCount: data.items?.length ?? 0,
        }
      );
      return NextResponse.json({ error: "Unrecognised price ID" }, { status: 500 });
    }

    if (status === "active" && plan) {
      const { error } = await supabase
        .from("users")
        .update({
          plan,
          store_limit: storeLimit,
          stripe_customer_id: data.customer_id ?? null,
          stripe_subscription_id: data.id ?? null,
          stripe_subscription_status: status,
        })
        .eq("id", userId);
      if (error) {
        reportError("Supabase update failed", error);
        return NextResponse.json({ error: "DB update failed" }, { status: 500 });
      }
      // Only on the transition into active — a subscription.updated for an
      // unrelated field (a card change, a quantity change) also arrives
      // with status 'active', and re-sending the welcome each time would
      // be spam.
      if (previousPlan !== plan) {
        notify(userId, (email) => sendUpgradeEmail(email, PLAN_INFO[plan].name, PLAN_LIMITS[plan]));
      }
    } else if (["paused", "past_due"].includes(status)) {
      // Grace period. past_due is ONE failed card charge — Paddle will retry
      // it over the following days, and most recover. Downgrading instantly
      // (the previous behaviour) meant a customer whose card blipped lost
      // access mid-cycle for something that usually fixes itself.
      //
      // So: record the status but KEEP the plan. The UI reads
      // stripe_subscription_status and warns the customer to update their
      // card (see app/billing/page.tsx). Only a real cancellation — handled
      // below and in subscription.canceled — actually revokes access.
      const { error } = await supabase
        .from("users")
        .update({ stripe_subscription_status: status })
        .eq("id", userId);
      if (error) {
        reportError("Supabase status update failed", error);
        return NextResponse.json({ error: "DB update failed" }, { status: 500 });
      }
      // The highest-value email in the set: an unnoticed past_due becomes
      // an involuntary cancellation, which is the cheapest churn there is
      // to prevent.
      if (status === "past_due" && previousStatus !== "past_due") {
        notify(userId, sendPaymentFailedEmail);
      }
    } else if (status === "canceled") {
      // Drop back to the Free tier's single-store allowance. Existing
      // stores beyond that are left intact (not deleted) — process-listings
      // and the store-creation limit both key off store_limit going
      // forward, so this only blocks NEW generations/stores until the
      // customer archives down or re-subscribes.
      const { error } = await supabase
        .from("users")
        .update({ plan: "none", store_limit: 1, stripe_subscription_status: status })
        .eq("id", userId);
      if (error) {
        reportError("Supabase downgrade failed", error);
        return NextResponse.json({ error: "DB update failed" }, { status: 500 });
      }
      if (previousPlan !== "none") notify(userId, sendCanceledEmail);
    }
  }

  if (type === "subscription.canceled") {
    const { error } = await supabase
      .from("users")
      .update({ plan: "none", store_limit: 1, stripe_subscription_status: "canceled" })
      .eq("id", userId);
    if (error) {
      reportError("Supabase cancel downgrade failed", error);
      return NextResponse.json({ error: "DB update failed" }, { status: 500 });
    }
    if (previousPlan !== "none") notify(userId, sendCanceledEmail);
  }

  return NextResponse.json({ received: true });
}
