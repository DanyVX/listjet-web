"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { parseStructuredAppError } from "@/lib/error-presentation";
import {
  applyEvent,
  initialGenerationState,
  type GenerationState,
  type GenerationResult,
} from "@/lib/useGenerationStream";
import { supabaseBrowser } from "@/lib/supabase-browser";

/**
 * Job-based generation: enqueue, then poll.
 *
 * Drop-in replacement for useGenerationStream — same `state` shape, same
 * `start/cancel/reset` surface — so the whole pipeline UI renders unchanged.
 * That's deliberate: jobs store the identical @@EVT@@ payloads the SSE
 * stream emitted, so both transports feed one reducer (applyEvent) rather
 * than growing a second copy that drifts.
 *
 * What this buys over the stream: no request-timeout ceiling (Vercel's 300s
 * limit killed large runs and wasn't ours to raise), and the customer can
 * close the tab and come back — the run keeps going server-side.
 */

const POLL_MS = 2000;
// Give up polling after this long with no terminal status. The server-side
// reaper is the real backstop (it fails stale jobs and returns quota); this
// only stops the browser hammering an endpoint forever if the tab is left
// open on a job that somehow never resolves.
const MAX_POLL_MS = 45 * 60 * 1000;

type JobRow = {
  id: string;
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
  progress: Record<string, unknown> | null;
  result: GenerationResult | null;
  error: string | null;
  error_code?: "EBAY_DAILY_LIMIT_EXCEEDED" | "UPSTREAM_ERROR";
  quota_status?: "not_charged" | "held" | "released" | "release_pending" | "unknown";
};

export function useGenerationJob() {
  const [state, setState] = useState<GenerationState>(initialGenerationState());
  const [jobId, setJobId] = useState<string | null>(null);
  const jobIdRef = useRef<string | null>(null);
  const stopRef = useRef(false);
  // Progress is throttled server-side to one write per ~2s, so the same
  // event arrives on several consecutive polls. Replaying it would re-run
  // the reducer and make item counters jump around.
  const lastEventRef = useRef<string>("");

  useEffect(() => {
    // Stop polling if the component unmounts mid-run — the job itself keeps
    // going server-side, which is the whole point.
    return () => {
      stopRef.current = true;
    };
  }, []);

  const reset = useCallback(() => {
    stopRef.current = true;
    jobIdRef.current = null;
    lastEventRef.current = "";
    setJobId(null);
    setState(initialGenerationState());
  }, []);

  const poll = useCallback(async (id: string, token: string) => {
    const startedAt = Date.now();
    stopRef.current = false;

    while (!stopRef.current) {
      await new Promise((r) => setTimeout(r, POLL_MS));
      if (stopRef.current || jobIdRef.current !== id) return;

      if (Date.now() - startedAt > MAX_POLL_MS) {
        setState((s) => ({
          ...s,
          running: false,
          finishedAt: Date.now(),
          error: {
            statusCode: 0, code: "JOB_POLL_TIMEOUT", job_id: id, quota_status: "unknown",
            message: "This run is taking unusually long. It may still finish — check your Listings in a few minutes.",
          },
        }));
        return;
      }

      let job: JobRow;
      try {
        const res = await fetch(`/api/jobs/${id}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          // A single failed poll is usually a blip; only give up on 404
          // (job genuinely gone) rather than on any transient error.
          if (res.status === 404) {
            setState((s) => ({
              ...s,
              running: false,
              finishedAt: Date.now(),
              error: { statusCode: 404, message: "That run could not be found." },
            }));
            return;
          }
          continue;
        }
        job = await res.json();
      } catch {
        continue; // network blip — try again next tick
      }

      if (job.progress) {
        const fingerprint = JSON.stringify(job.progress);
        if (fingerprint !== lastEventRef.current) {
          lastEventRef.current = fingerprint;
          applyEvent(job.progress, setState);
        }
      }

      if (job.status === "succeeded" && job.result) {
        applyEvent({ type: "result", data: { ...job.result, exportTrackingMode: "verified_job" } }, setState);
        return;
      }
      if (job.status === "failed") {
        setState((s) => ({ ...s, running: false, finishedAt: Date.now(), error: {
          statusCode: 500, code: job.error_code ?? "UPSTREAM_ERROR", message: job.error ?? "Something went wrong.", job_id: id, quota_status: job.quota_status ?? "unknown",
        } }));
        return;
      }
      if (job.status === "canceled") {
        setState((s) => ({ ...s, running: false, finishedAt: Date.now() }));
        return;
      }
    }
  }, []);

  const start = useCallback(
    async (payload: Record<string, unknown>, token: string) => {
      setState({ ...initialGenerationState(), running: true, startedAt: Date.now() });
      lastEventRef.current = "";

      let res: Response;
      try {
        res = await fetch("/api/jobs", {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
          body: JSON.stringify(payload),
        });
      } catch {
        setState((s) => ({
          ...s,
          running: false,
          error: { statusCode: 0, message: "Network error — could not reach ListJet. Check your connection and try again." },
        }));
        return;
      }

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setState((s) => ({
          ...s,
          running: false,
          error: { statusCode: res.status, ...parseStructuredAppError(data, `Couldn't queue your run (${res.status}).`) },
        }));
        return;
      }

      jobIdRef.current = data.job_id;
      setJobId(data.job_id);
      void poll(data.job_id, token);
    },
    [poll]
  );

  /** Ask the server to stop. A queued job cancels immediately; a running one
   *  stops after the current item so quota reconciles against real output. */
  const cancel = useCallback(async () => {
    const id = jobIdRef.current;
    if (!id) {
      setState((s) => ({ ...s, running: false }));
      return;
    }
    try {
      const { data } = await supabaseBrowser.auth.getSession();
      const response = await fetch(`/api/jobs/${id}/cancel`, {
        method: "POST",
        headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` },
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok && body.quota_status === "release_pending") setState((s) => ({ ...s, error: { statusCode: 0, code: "QUOTA_RELEASE_PENDING", quota_status: "release_pending", job_id: id, message: "Cancellation was requested, but quota release needs verification." } }));
      if (!response.ok) setState((s) => ({ ...s, error: { statusCode: response.status, ...parseStructuredAppError({ ...body, job_id: id }, "Could not request cancellation.") } }));
    } catch {
      setState((s) => ({ ...s, error: { statusCode: 0, code: "NETWORK_ERROR", quota_status: "unknown", job_id: id, message: "Cancellation could not be confirmed. Check the job status." } }));
    }
  }, []);

  /** Reattach to a job already in flight — powers "a batch is still running"
   *  after the customer navigates away and comes back. */
  const attach = useCallback(
    (id: string, token: string) => {
      jobIdRef.current = id;
      setJobId(id);
      setState({ ...initialGenerationState(), running: true, startedAt: Date.now() });
      void poll(id, token);
    },
    [poll]
  );

  return { state, start, cancel, reset, attach, jobId };
}
