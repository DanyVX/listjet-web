import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/*
 * /api/inventory/delete
 * -----------------------
 * Deletes an inventory row AND, for ListJet-sourced items, the matching
 * dedupe_seen_items entry — so the item stops being permanently excluded
 * from future generations. dedupe_seen_items has no RLS policies (service-
 * role only, see supabase-migration-dedupe-registry.sql), so this can't be
 * done from the browser client the way a manual row's delete is; it has to
 * go through this route with the service-role key.
 *
 * inventory_items itself IS deletable directly from the browser under RLS
 * (see app/inventory/page.tsx's deleteItem for manual rows) — this route
 * exists specifically to also reach the dedupe registry in the same
 * action, not because deleting the inventory row itself needs elevated
 * access.
 */
export async function POST(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }
  const userId = authData.user.id;

  let body: { inventory_item_id?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const itemId = typeof body.inventory_item_id === "string" ? body.inventory_item_id.trim() : "";
  if (!itemId) {
    return NextResponse.json({ error: "Missing inventory_item_id." }, { status: 400 });
  }

  const { data: item, error: itemError } = await admin
    .from("inventory_items")
    .select("id, user_id, store_id, source, source_item_id")
    .eq("id", itemId)
    .single();

  if (itemError || !item || item.user_id !== userId) {
    return NextResponse.json({ error: "Listing not found." }, { status: 404 });
  }

  const { error: deleteError } = await admin.from("inventory_items").delete().eq("id", itemId);
  if (deleteError) {
    return NextResponse.json({ error: "Could not delete the listing." }, { status: 500 });
  }

  // Same normalization core/dedupe.py's _key() applies (strip + uppercase)
  // — dedupe_seen_items' primary key is (account_id, seller_item_id), so a
  // mismatched case would silently no-op instead of clearing the block.
  let dedupeCleared = false;
  if (item.source === "listjet" && item.source_item_id) {
    const sellerItemId = String(item.source_item_id).trim().toUpperCase();
    const { error: dedupeError } = await admin
      .from("dedupe_seen_items")
      .delete()
      .eq("account_id", item.store_id)
      .eq("seller_item_id", sellerItemId);
    dedupeCleared = !dedupeError;
  }

  return NextResponse.json({ deleted: true, dedupe_cleared: dedupeCleared });
}
