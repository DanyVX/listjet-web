import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { reportError } from "@/lib/observability";

// Marketplace -> the country/currency/site_id that always go with it.
// Deriving these server-side (rather than trusting client-supplied
// country/currency independently) guarantees a store can't end up with
// an inconsistent combination like marketplace=EBAY_US + currency=GBP.
// NOTE: the "UK" site_id token (used to build the eBay File Exchange
// Action(SiteID=...) header) was not independently confirmed against
// eBay's own documentation — see listjet-api/core/config.py's
// _FILE_EXCHANGE_VERSION comment and the UK-expansion plan notes.
const MARKETPLACES: Record<string, { country: string; currency: string; site_id: string }> = {
  EBAY_US: { country: "US", currency: "USD", site_id: "US" },
  EBAY_GB: { country: "GB", currency: "GBP", site_id: "UK" },
};

/*
 * /api/stores
 * -----------
 * Store management for multi-store accounts. Creation goes through the
 * create_store_if_within_limit() Postgres function (see
 * supabase-migration-stores.sql) so the customer's paid store limit is
 * enforced atomically — `stores` deliberately has no insert policy for
 * `authenticated`, so a direct client-side insert can't bypass the limit.
 */

async function getAuthedUser(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return { error: NextResponse.json({ error: "Please log in." }, { status: 401 }) } as const;
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return {
      error: NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 }),
    } as const;
  }
  return { admin, userId: authData.user.id } as const;
}

export async function POST(req: NextRequest) {
  const auth = await getAuthedUser(req);
  if ("error" in auth) return auth.error;
  const { admin, userId } = auth;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const ebaySellerUsername =
    typeof body.ebay_seller_username === "string" ? body.ebay_seller_username.trim().slice(0, 80) : "";

  const marketplace = typeof body.marketplace === "string" && body.marketplace in MARKETPLACES
    ? body.marketplace
    : "EBAY_US";
  const { country, currency, site_id } = MARKETPLACES[marketplace];

  const { data, error } = await admin.rpc("create_store_if_within_limit", {
    p_user_id: userId,
    p_name: name || "My Store",
    p_marketplace: marketplace,
    p_country: country,
    p_currency: currency,
    p_site_id: site_id,
  });

  if (error) {
    reportError("create_store_if_within_limit failed", error);
    return NextResponse.json({ error: "Could not create the store. Please try again." }, { status: 500 });
  }

  const result = Array.isArray(data) ? data[0] : data;
  if (!result?.granted) {
    return NextResponse.json(
      {
        error: `You've used all ${result?.store_limit ?? 1} store(s) included in your plan. Add more from the Billing page.`,
        store_count: result?.store_count ?? 0,
        store_limit: result?.store_limit ?? 1,
      },
      { status: 403 }
    );
  }

  if (ebaySellerUsername) {
    await admin.from("stores").update({ ebay_seller_username: ebaySellerUsername }).eq("id", result.store_id);
  }

  return NextResponse.json({
    store_id: result.store_id,
    store_count: result.store_count,
    store_limit: result.store_limit,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await getAuthedUser(req);
  if ("error" in auth) return auth.error;
  const { admin, userId } = auth;

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const storeId = typeof body.store_id === "string" ? body.store_id : "";
  if (!storeId) {
    return NextResponse.json({ error: "store_id is required." }, { status: 400 });
  }

  const { data: store, error: fetchError } = await admin
    .from("stores")
    .select("id, user_id, status")
    .eq("id", storeId)
    .single();

  if (fetchError || !store || store.user_id !== userId) {
    return NextResponse.json({ error: "Store not found." }, { status: 404 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.name === "string" && body.name.trim()) {
    updates.name = body.name.trim().slice(0, 80);
  }
  if (typeof body.ebay_seller_username === "string") {
    updates.ebay_seller_username = body.ebay_seller_username.trim().slice(0, 80) || null;
  }
  if (body.status === "active" || body.status === "archived") {
    if (body.status === "active" && store.status === "archived") {
      // Reactivating a previously-archived store still competes for the
      // customer's paid store limit. Best-effort check (not the atomic
      // FOR UPDATE guard store creation uses) — reactivation is a rare,
      // low-contention action, so a plain check-then-update is enough.
      const { count } = await admin
        .from("stores")
        .select("id", { count: "exact", head: true })
        .eq("user_id", userId)
        .eq("status", "active");
      const { data: userRow } = await admin.from("users").select("store_limit").eq("id", userId).single();
      const limit = userRow?.store_limit ?? 1;
      if ((count ?? 0) >= limit) {
        return NextResponse.json(
          { error: `You're already using all ${limit} store(s) included in your plan.` },
          { status: 403 }
        );
      }
    }
    updates.status = body.status;
  }

  if (Object.keys(updates).length === 0) {
    return NextResponse.json({ error: "Nothing to update." }, { status: 400 });
  }

  const { error: updateError } = await admin.from("stores").update(updates).eq("id", storeId);
  if (updateError) {
    reportError("store update failed", updateError);
    return NextResponse.json({ error: "Could not update the store." }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
