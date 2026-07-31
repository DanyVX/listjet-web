import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { sendWelcomeEmail } from "@/lib/email";
import { reportError } from "@/lib/observability";

/*
 * POST /api/welcome — send the welcome email, at most once per account.
 *
 * Called by the client after a successful signup. There's no server-side
 * hook on Supabase Auth signup we control (the users row is created by a
 * Postgres trigger, which can't send mail), so the client is the trigger.
 *
 * That means it can be called repeatedly — a double-submit, a retry, a
 * customer signing up and coming back. Idempotency comes from a
 * conditional update: the row is stamped with `.is("welcome_email_sent_at",
 * null)` and only the request whose update actually returns a row goes on
 * to send. Two concurrent calls both attempt the update; exactly one gets
 * a row back.
 *
 * The stamp is written BEFORE sending, and rolled back if the send fails.
 * The alternative — send first, then stamp — sends twice under a race,
 * and a duplicate welcome email is worse than a missing one.
 *
 * Always returns 200. The customer's signup already succeeded; a mail
 * failure is not something to show them an error about.
 */

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return NextResponse.json({ sent: false }, { status: 401 });

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ sent: false }, { status: 401 });
  }

  const user = authData.user;
  const email = user.email;
  if (!email) return NextResponse.json({ sent: false });

  const { data: claimed, error: claimError } = await admin
    .from("users")
    .update({ welcome_email_sent_at: new Date().toISOString() })
    .eq("id", user.id)
    .is("welcome_email_sent_at", null)
    .select("id");

  if (claimError) {
    reportError("welcome claim failed", claimError, { userId: user.id });
    return NextResponse.json({ sent: false });
  }
  // Someone else already claimed it (or already sent it). Nothing to do.
  if (!claimed || claimed.length === 0) {
    return NextResponse.json({ sent: false, reason: "already_sent" });
  }

  const name = (user.user_metadata?.display_name as string | undefined)?.trim() || undefined;
  const ok = await sendWelcomeEmail(email, name);

  if (!ok) {
    // Release the claim so a later attempt can retry. sendWelcomeEmail
    // returns false both when Resend fails AND when it isn't configured
    // at all — in the unconfigured case this correctly leaves the column
    // null, so turning Resend on later doesn't skip everyone who signed
    // up before it existed.
    await admin.from("users").update({ welcome_email_sent_at: null }).eq("id", user.id);
  }

  return NextResponse.json({ sent: ok });
}
