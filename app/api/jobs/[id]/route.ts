import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";

/*
 * GET /api/jobs/[id] — poll a generation job.
 *
 * The frontend hits this every ~2s while a job is queued or running. Kept
 * deliberately cheap: `result` holds the final payload MINUS the CSV bodies
 * (those live in storage via generation_runs), so this stays a small row read
 * rather than shipping multi-MB CSVs on every poll tick.
 */

export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;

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

  const { data: job, error } = await admin
    .from("generation_jobs")
    .select(
      "id, user_id, store_id, status, progress, result, request, error, error_code, quota_status, granted, run_id, created_at, started_at, finished_at"
    )
    .eq("id", id)
    .single();

  // Ownership is enforced HERE, not by RLS: this route uses the service-role
  // client, which bypasses RLS entirely, so without an explicit check any
  // authenticated user could read any job by guessing its id. 404 rather
  // than 403 so the response doesn't confirm that someone else's job exists.
  if (error || !job || job.user_id !== authData.user.id) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  const { user_id: _ownerId, request, ...safe } = job;
  // Do not expose the complete request; these fields are needed to display
  // and save a recovered preview with its original settings.
  const requestContext = {
    quantity: typeof request?.quantity === "number" && Number.isInteger(request.quantity) && request.quantity > 0 ? request.quantity : 1,
    location: typeof request?.location === "string" ? request.location : "",
  };
  const quotaStatus = safe.quota_status === "held" && !["queued", "running"].includes(safe.status) ? "unknown" : safe.quota_status;
  return NextResponse.json({ ...safe, request_context: requestContext, quota_status: quotaStatus });
}
