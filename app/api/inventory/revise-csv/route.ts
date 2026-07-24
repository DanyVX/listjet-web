import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/*
 * /api/inventory/revise-csv
 * --------------------------
 * Proxies to the Python API's /revise-csv: turns edited listing rows back
 * into a ready-to-upload eBay bulk CSV with Action=Revise. Ownership isn't
 * re-checked here beyond "is this a logged-in ListJet user" — by the time
 * the browser has the original row to edit, it already fetched the source
 * CSV via a Storage signed URL (RLS-gated), so it has already proven it
 * owns that data. The Python endpoint itself enforces which fields can't
 * be changed (identity/format columns) — this route just forwards.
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

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const apiUrl = process.env.PYTHON_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Backend not configured. Set PYTHON_API_URL (see DEPLOY.md)." },
      { status: 503 }
    );
  }

  try {
    const upstream = await fetch(`${apiUrl.replace(/\/$/, "")}/revise-csv`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-Key": process.env.PYTHON_API_KEY ?? "" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });

    if (!upstream.ok) {
      const data = await upstream.json().catch(() => ({}));
      const msg = (data as { detail?: string }).detail || `Backend error (${upstream.status})`;
      return NextResponse.json({ error: msg }, { status: upstream.status });
    }

    const csvText = await upstream.text();
    return new NextResponse(csvText, {
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": upstream.headers.get("content-disposition") ?? 'attachment; filename="ebay_revise.csv"',
      },
    });
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    return NextResponse.json(
      { error: timeout ? "Backend timed out — try again." : "Couldn't reach the backend." },
      { status: timeout ? 504 : 502 }
    );
  }
}
