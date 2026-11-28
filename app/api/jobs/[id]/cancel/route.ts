import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { reportError } from "@/lib/observability";

/*
 * POST /api/jobs/[id]/cancel
 *
 * Two very different cases:
 *
 *   queued  — nothing has run, so nothing was produced. Mark it canceled and
 *             return the whole reservation right here. No worker will ever
 *             claim it (the claim query only looks at status='queued'), so
 *             this route is the only thing that can reconcile it.
 *
 *   running — the worker owns the job. We can't release quota from here
 *             without knowing how many listings it already produced, and
 *             guessing would either overcharge the customer or hand back
 *             quota for work that actually happened. So we only set a flag;
 *             the worker checks it between items, stops, and reconciles
 *             against its real row count on the way out.
 *
 * That split is the whole reason cancel isn't a single UPDATE.
 */

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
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
    .select("id, user_id, status, granted, progress, quota_status")
    .eq("id", id)
    .single();

  // Service-role client bypasses RLS — ownership must be checked explicitly.
  if (error || !job || job.user_id !== authData.user.id) {
    return NextResponse.json({ error: "Job not found." }, { status: 404 });
  }

  if (job.status === "succeeded" || job.status === "failed" || job.status === "canceled") {
    return NextResponse.json({ status: job.status, job_id: id, quota_status: job.quota_status === "held" ? "unknown" : (job.quota_status ?? "unknown"), message: "This run already finished." });
  }

  if (job.status === "queued") {
    // Conditional on status so we can't race the worker claiming it between
    // our read and our write — if the claim lands first, this updates zero
    // rows and we fall through to the running path instead of double-
    // releasing quota the worker is now responsible for.
    const { data: updated } = await admin
      .from("generation_jobs")
      .update({ status: "canceled", finished_at: new Date().toISOString() })
      .eq("id", id)
      .eq("status", "queued")
      .select("id");

    if (updated && updated.length > 0) {
      const { error: releaseError } = await admin.rpc("release_listing_usage", {
        p_user_id: job.user_id,
        p_release: job.granted,
        p_daily_tracking: true,
      });
      if (releaseError) reportError("release_listing_usage failed on cancel", releaseError);
      const quotaStatus = releaseError ? "release_pending" : "released";
      const { error: statusError } = await admin.from("generation_jobs").update({ quota_status: quotaStatus }).eq("id", id);
      if (statusError) reportError("cancel quota status update failed", statusError);
      return NextResponse.json({ status: "canceled", job_id: id, quota_status: quotaStatus });
    }
    // Fell through: the worker claimed it first. Treat as running.
  }

  const progress = (job.progress as Record<string, unknown> | null) ?? {};
  const { error: flagError } = await admin
    .from("generation_jobs")
    .update({ progress: { ...progress, cancel_requested: true } })
    .eq("id", id)
    .eq("status", "running");

  if (flagError) {
    reportError("cancel flag write failed", flagError);
    return NextResponse.json({ error: "Couldn't cancel this run." }, { status: 500 });
  }

  return NextResponse.json({
    status: "canceling",
    job_id: id, quota_status: "held",
    message: "Stopping after the current item. Quota reconciliation will follow.",
  });
}
