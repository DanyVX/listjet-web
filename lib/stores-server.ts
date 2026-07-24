import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export type OwnedStore = {
  id: string;
  user_id: string;
  status: string;
};

/**
 * Look up a store by id and confirm the authenticated user owns it and it's
 * active. Shared by every route that accepts a store_id from the client —
 * these routes use the service-role client, so RLS (which already scopes
 * `stores` to its owner for the browser) doesn't protect them here; this is
 * the server-side equivalent check.
 */
export async function resolveOwnedStore(
  admin: SupabaseClient,
  userId: string,
  storeId: unknown
): Promise<{ store: OwnedStore } | { error: NextResponse }> {
  const id = typeof storeId === "string" ? storeId.trim() : "";
  if (!id) {
    return { error: NextResponse.json({ error: "Select a store first." }, { status: 400 }) };
  }

  const { data: store, error } = await admin
    .from("stores")
    .select("id, user_id, status")
    .eq("id", id)
    .single();

  if (error || !store || store.user_id !== userId) {
    return { error: NextResponse.json({ error: "Store not found." }, { status: 404 }) };
  }
  if (store.status !== "active") {
    return {
      error: NextResponse.json(
        { error: "This store is archived — reactivate it from the Stores page first." },
        { status: 403 }
      ),
    };
  }
  return { store: store as OwnedStore };
}
