import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/*
 * /api/categories/search
 * -----------------------
 * Proxies the Python API's /categories/search for the category-mapping
 * type-ahead picker. Read-only and not store-scoped — just the bundled/
 * synced eBay taxonomy for a marketplace — so this only requires the
 * caller to be logged in, not to own any particular store.
 */

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  rec.n += 1;
  return rec.n > 60; // brisk typing, not scraping
}

export async function GET(req: NextRequest) {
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

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  const marketplace = searchParams.get("marketplace") === "EBAY_GB" ? "EBAY_GB" : "EBAY_US";
  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const apiUrl = process.env.PYTHON_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Backend not configured. Set PYTHON_API_URL (see DEPLOY.md)." },
      { status: 503 }
    );
  }

  try {
    const upstream = await fetch(
      `${apiUrl.replace(/\/$/, "")}/categories/search?${new URLSearchParams({ q, marketplace })}`,
      {
        headers: { "X-API-Key": process.env.PYTHON_API_KEY ?? "" },
        signal: AbortSignal.timeout(15_000),
      }
    );
    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const msg = (data as { detail?: string }).detail || `Lookup failed (${upstream.status})`;
      return NextResponse.json({ error: msg }, { status: upstream.status });
    }
    return NextResponse.json(data);
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "The lookup is responding slowly — try again." : "Couldn't reach the backend." },
      { status: timeout ? 504 : 502 }
    );
  }
}
