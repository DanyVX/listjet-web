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
import { jobRecoveryKey, readRecoveryJob, writeRecoveryJob, clearRecoveryJob } from "@/lib/job-recovery";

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
  store_id: string;
  request_context: { quantity: number; location: string };
  status: "queued" | "running" | "succeeded" | "failed" | "canceled";
  progress: Record<string, unknown> | null;
  result: GenerationResult | null;
  error: string | null;
  error_code?: "EBAY_DAILY_LIMIT_EXCEEDED" | "UPSTREAM_ERROR";
  quota_status?: "not_charged" | "held" | "released" | "release_pending" | "unknown";
};

export function useGenerationJob(userId: string | null, storeId: string | null) {
  const [state, setState] = useState<GenerationState>(initialGenerationState());
  const [jobId, setJobId] = useState<string | null>(null);
  const [jobStoreId, setJobStoreId] = useState<string | null>(null);
  const [requestContext, setRequestContext] = useState<{ quantity: number; location: string } | null>(null);
  const [recoveryAvailable, setRecoveryAvailable] = useState(true);
  const jobIdRef = useRef<string | null>(null);
  const stopRef = useRef(false);
  const scopeKey = userId && storeId ? jobRecoveryKey(userId, storeId) : null;
  const currentScope = useRef(scopeKey);
  currentScope.current = scopeKey;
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
    if (scopeKey) {
      try { clearRecoveryJob(window.localStorage, scopeKey); } catch { /* Storage may be disabled. */ }
    }
    stopRef.current = true;
    jobIdRef.current = null;
    lastEventRef.current = "";
    setJobId(null);
    setJobStoreId(null);
    setRequestContext(null);
    setRecoveryAvailable(true);
    setState(initialGenerationState());
  }, [scopeKey]);

  const poll = useCallback(async (id: string, token: string, expectedStore: string) => {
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
        if (stopRef.current || jobIdRef.current !== id) return;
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

      if (stopRef.current || jobIdRef.current !== id) return;
      if (job.store_id !== expectedStore) {
        setState((s) => ({ ...s, running: false, finishedAt: Date.now(), error: {
          statusCode: 404, message: "This run belongs to a different store. Select that store to view it.",
        } }));
        return;
      }
      if (job.request_context) setRequestContext(job.request_context);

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
      const startingScope = scopeKey;
      const startingStore = storeId;
      if (!startingScope || !startingStore) {
        setState((s) => ({ ...s, running: false, error: { statusCode: 0, message: "Select a store and sign in before starting a run." } }));
        return;
      }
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
        if (currentScope.current !== startingScope) return;
        setState((s) => ({
          ...s,
          running: false,
          error: { statusCode: 0, message: "Network error — could not reach ListJet. Check your connection and try again." },
        }));
        return;
      }

      const data = await res.json().catch(() => ({}));

      if (!res.ok && currentScope.current !== startingScope) return;

      if (!res.ok) {
        setState((s) => ({
          ...s,
          running: false,
          error: { statusCode: res.status, ...parseStructuredAppError(data, `Couldn't queue your run (${res.status}).`) },
        }));
        return;
      }

      if (typeof data.job_id !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(data.job_id)) {
        setState((s) => ({ ...s, running: false, error: { statusCode: 0, message: "The server did not return a job ID. Check your runs before retrying." } }));
        return;
      }
      let saved = false;
      try { saved = writeRecoveryJob(window.localStorage, startingScope, data.job_id); } catch { /* Storage may be disabled. */ }
      if (currentScope.current !== startingScope) return;
      setRecoveryAvailable(saved);
      jobIdRef.current = data.job_id;
      setJobStoreId(startingStore);
      setJobId(data.job_id);
      void poll(data.job_id, token, startingStore);
    },
    [poll, scopeKey, storeId]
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
      if (!scopeKey || !storeId) return;
      let saved = false;
      try { saved = writeRecoveryJob(window.localStorage, scopeKey, id); } catch { /* Storage may be disabled. */ }
      setRecoveryAvailable(saved);
      jobIdRef.current = id;
      setJobStoreId(storeId);
      setJobId(id);
      setState({ ...initialGenerationState(), running: true, startedAt: Date.now() });
      if (storeId) void poll(id, token, storeId);
    },
    [poll, scopeKey, storeId]
  );

  useEffect(() => {
    let active = true;
    stopRef.current = true;
    jobIdRef.current = null;
    setJobId(null);
    setJobStoreId(null);
    setRequestContext(null);
    setRecoveryAvailable(true);
    setState(initialGenerationState());
    lastEventRef.current = "";
    if (scopeKey && storeId) {
      let id: string | null = null;
      try { id = readRecoveryJob(window.localStorage, scopeKey); } catch { /* Storage may be disabled. */ }
      if (id) {
        void supabaseBrowser.auth.getSession().then(({ data, error }) => {
          if (!active || !id) return;
          if (!error && data.session?.user.id === userId && data.session.access_token) {
            attach(id, data.session.access_token);
          } else {
            setState((s) => ({ ...s, error: { statusCode: 401, code: "AUTH_ERROR", job_id: id, quota_status: "unknown", message: "Sign in to restore this run." } }));
          }
        }).catch(() => {
          if (active && id) setState((s) => ({ ...s, error: { statusCode: 0, code: "NETWORK_ERROR", job_id: id, quota_status: "unknown", message: "Could not restore this run. Check your connection and try again." } }));
        });
      }
    }
    return () => { active = false; stopRef.current = true; jobIdRef.current = null; };
  }, [scopeKey, storeId, userId, attach]);

  const forgetRecovery = useCallback(() => {
    if (scopeKey) {
      try { clearRecoveryJob(window.localStorage, scopeKey); } catch { /* Storage may be disabled. */ }
    }
  }, [scopeKey]);

  return { state, start, cancel, reset, attach, jobId, jobStoreId, forgetRecovery, requestContext, recoveryAvailable };
}
