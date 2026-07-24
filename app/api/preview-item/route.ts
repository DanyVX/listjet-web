import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { resolveOwnedStore } from "@/lib/stores-server";

/*
 * /api/preview-item
 * ------------------
 * Proxies the Python API's /item-preview for the interactive single-item
 * flow: as the user adds each item number, this returns the item's
 * title/price (or a clear error) so they get feedback per item instead of
 * at the end of the session. Read-only — consumes no plan quota; quota is
 * reserved when the accumulated batch is generated via /api/process-listings.
 */

// Per-instance rate limit — previews cost an eBay API call each, so don't
// let one client hammer them.
const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  rec.n += 1;
  return rec.n > 60; // 60 previews/min/IP — brisk manual entry, not scraping
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (limited(ip)) {
    return NextResponse.json(
      { error: "Slow down a little — too many lookups at once." },
      { status: 429 }
    );
  }

  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in first." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json(
      { error: "Your session expired — please log in again." },
      { status: 401 }
    );
  }

  let body: { item_id?: unknown; store_id?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const itemId = String(body.item_id ?? "").trim();
  if (!/^\d{9,19}$/.test(itemId)) {
    return NextResponse.json(
      { error: "That's not an eBay item number — they're the 9-19 digit numbers in a listing's URL." },
      { status: 400 }
    );
  }

  const storeResolution = await resolveOwnedStore(admin, authData.user.id, body.store_id);
  if ("error" in storeResolution) return storeResolution.error;
  const { store } = storeResolution;

  const apiUrl = process.env.PYTHON_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Backend not configured. Set PYTHON_API_URL (see DEPLOY.md)." },
      { status: 503 }
    );
  }

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/item-preview`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-API-Key": process.env.PYTHON_API_KEY ?? "",
      },
      body: JSON.stringify({ item_id: itemId, account_id: store.id }),
      signal: AbortSignal.timeout(30_000),
    });
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const msg = (data as { detail?: string }).detail || `Lookup failed (${upstream.status})`;
      return NextResponse.json({ error: msg }, { status: upstream.status });
    }
    return NextResponse.json(data);
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "eBay is responding slowly — try that item again." : "Couldn't reach the backend." },
      { status: timeout ? 504 : 502 }
    );
  }
}
