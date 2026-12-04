import { NextRequest, NextResponse, after } from "next/server";
import { prepareGeneration, buildPipelinePayload } from "@/lib/generation-request";
import { reportError } from "@/lib/observability";

/*
 * POST /api/jobs — enqueue a generation.
 *
 * Same auth, store resolution, item validation and atomic quota reservation
 * as the older synchronous routes (all of it lives in prepareGeneration), but
 * instead of calling the Python service and holding the connection open, it
 * writes a row to generation_jobs and returns immediately.
 *
 * That removes the ceiling that made large runs impossible: the old path was
 * bounded by Vercel's 300s function limit, which is not ours to raise, and no
 * timeout tuning fixes a run that legitimately takes longer than the platform
 * allows. It also means closing the tab no longer kills the run.
 *
 * Quota reconciliation moves to the worker: it releases (granted - rows) when
 * it finishes. This route only releases if the enqueue itself fails, since at
 * that point no worker will ever see the job.
 */

const hits = new Map<string, { n: number; t: number }>();
function limited(ip: string): number {
  const now = Date.now();
  const rec = hits.get(ip);
  if (!rec || now - rec.t > 60_000) {
    hits.set(ip, { n: 1, t: now });
    return 0;
  }
  rec.n += 1;
  return rec.n > 4 ? Math.max(1, Math.ceil((60_000 - (now - rec.t)) / 1000)) : 0;
}

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0] ?? "unknown";
  const retryAfter = limited(ip);
  if (retryAfter) {
    return NextResponse.json(
      { error: "Too many generations at once — wait and retry.", code: "RATE_LIMITED_LOCAL", retry_after_seconds: retryAfter, quota_status: "not_charged" },
      { status: 429 }
    );
  }

  const prepared = await prepareGeneration(req);
  if ("error" in prepared) return prepared.error;

  const { admin, userId, store, granted, release } = prepared;

  // One active job per store, matching the Python service's single-flight
  // guard. Without this a user could queue five jobs for the same store and
  // the worker would run them back to back against the same dedupe registry
  // — each one seeing the previous one's items as already-listed.
  const { data: active, error: activeError } = await admin
    .from("generation_jobs")
    .select("id")
    .eq("store_id", store.id)
    .in("status", ["queued", "running"])
    .limit(1);

  if (activeError) {
    reportError("generation_jobs active lookup failed", activeError);
    const released = await release(granted);
    return NextResponse.json({ code: "UPSTREAM_ERROR", message: "Could not check for an active generation. Please try again.", quota_status: released ? "released" : "release_pending" }, { status: 503 });
  }
  if (active && active.length > 0) {
    const released = await release(granted);
    return NextResponse.json(
      {
        code: "JOB_STILL_RUNNING",
        message: "A generation is already running for this store — wait for it to finish before starting another.",
        quota_status: released ? "released" : "release_pending",
        job_id: active[0].id,
      },
      { status: 409 }
    );
  }

  const payload = await buildPipelinePayload(prepared);

  const { data: job, error: insertError } = await admin
    .from("generation_jobs")
    .insert({
      user_id: userId,
      store_id: store.id,
      status: "queued",
      quota_status: "held",
      request: payload,
      granted,
    })
    .select("id")
    .single();

  if (insertError || !job) {
    // Nothing will ever claim this job, so the reservation has to come back
    // here — it's the one failure the worker can't reconcile.
    reportError("generation_jobs insert failed", insertError);
    const released = await release(granted);
    return NextResponse.json(
      { code: "UPSTREAM_ERROR", message: "Couldn't queue your generation. Please try again.", quota_status: released ? "released" : "release_pending" },
      { status: 500 }
    );
  }

  // Nudge the worker so a queued job starts in ~0s instead of waiting for
  // the next poll tick. Deliberately fire-and-forget via after(): the job is
  // already durably queued, so if this nudge fails the only cost is up to
  // one poll interval of latency. Never let it fail the request.
  const apiUrl = process.env.PYTHON_API_URL;
  if (apiUrl) {
    after(async () => {
      try {
        await fetch(`${apiUrl.replace(/\/$/, "")}/jobs/claim-hint`, {
          method: "POST",
          headers: { "X-API-Key": process.env.PYTHON_API_KEY ?? "" },
          signal: AbortSignal.timeout(3000),
        });
      } catch {
        // Worker will pick it up on its next poll.
      }
    });
  }

  return NextResponse.json({ job_id: job.id });
}
