import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

// naive in-memory rate limit (per lambda instance) — fine for beta
const hits = new Map<string, { n: number; t: number }>();
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 5;

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > WINDOW_MS) {
    hits.set(ip, { n: 1, t: now });
    return false;
  }
  rec.n += 1;
  return rec.n > MAX_PER_WINDOW;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Try again in a minute." },
      { status: 429 }
    );
  }

  let body: { email?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = (body.email || "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Invalid email address." }, { status: 400 });
  }

  try {
    const db = supabaseAdmin();
    const { error } = await db.from("waitlist").insert({ email, source: "landing" });

    if (error) {
      // 23505 = unique_violation -> already signed up: treat as success
      if (error.code === "23505") {
        return NextResponse.json({
          message: "You're already on the list — we'll be in touch!",
        });
      }
      console.error("[waitlist] insert error:", error.message);
      return NextResponse.json(
        { error: "Could not save your email. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      message: "You're on the list. We'll be in touch soon.",
    });
  } catch (e) {
    console.error("[waitlist] server error:", e);
    return NextResponse.json(
      { error: "Server not configured yet. Please try later." },
      { status: 500 }
    );
  }
}
