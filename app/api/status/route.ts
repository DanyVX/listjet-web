import { NextResponse } from "next/server";

/**
 * GET /api/status
 *
 * Real, live status check — not a hardcoded indicator. Pings the
 * ListJet Python backend's /health endpoint server-side (avoiding
 * CORS and keeping PYTHON_API_URL out of the client bundle) and
 * reports back what it actually found. If PYTHON_API_URL isn't
 * configured, or the backend doesn't respond, that's reflected
 * honestly rather than papered over.
 *
 * A prior version of this indicator was removed for always showing
 * "Operational" regardless of real state — this route exists so the
 * UI can show the truth instead.
 */

export const dynamic = "force-dynamic";

type ServiceState = "operational" | "degraded" | "down" | "unconfigured";

export async function GET() {
  const apiUrl = process.env.PYTHON_API_URL;

  let api: ServiceState = "unconfigured";
  let apiDetail = "Backend URL not configured.";
  let ebayCreds: ServiceState = "unconfigured";
  let worker: ServiceState = "unconfigured";
  let workerDetail = "Not checked — backend unreachable.";

  if (apiUrl) {
    try {
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/health`, {
        // 3s, not 5s: an uptime monitor hitting this every minute needs a
        // verdict faster than a user would wait, and Render's free tier can
        // take far longer than 5s to cold-start anyway — that's "degraded"
        // either way, so waiting longer buys nothing.
        signal: AbortSignal.timeout(3000),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        api = "operational";
        apiDetail = "Backend reachable.";
        ebayCreds = data.creds ? "operational" : "down";

        // Worker liveness is the check that actually predicts customer
        // pain: the API can answer /health perfectly while the background
        // job loop has died, and then every queued generation just sits
        // there. Stale = last poll older than 3 poll intervals (~15s),
        // with slack for clock skew between the two hosts.
        const w = (data.worker ?? {}) as { enabled?: boolean; last_poll_at?: string | null; running_job?: string | null };
        if (!w.enabled) {
          worker = "unconfigured";
          workerDetail = "Job worker not configured on the backend.";
        } else if (!w.last_poll_at) {
          worker = "degraded";
          workerDetail = "Job worker has not polled yet.";
        } else {
          const ageMs = Date.now() - new Date(w.last_poll_at).getTime();
          if (ageMs > 60_000) {
            worker = "down";
            workerDetail = `Job worker last polled ${Math.round(ageMs / 1000)}s ago — queued generations may be stuck.`;
          } else {
            worker = "operational";
            workerDetail = w.running_job ? "Processing a generation." : "Idle and polling.";
          }
        }
      } else {
        api = "degraded";
        apiDetail = `Backend responded with HTTP ${res.status}.`;
      }
    } catch {
      api = "down";
      apiDetail = "Backend did not respond within 3s.";
    }
  }

  const overall: ServiceState =
    api === "operational" && ebayCreds === "operational" && worker !== "down"
      ? "operational"
      : api === "down"
      ? "down"
      : "degraded";

  return NextResponse.json({
    overall,
    checkedAt: new Date().toISOString(),
    services: [
      { name: "Application", state: "operational" as ServiceState, detail: "You're looking at it." },
      { name: "Generation API", state: api, detail: apiDetail },
      { name: "Job worker", state: worker, detail: workerDetail },
      { name: "eBay credentials", state: ebayCreds, detail: ebayCreds === "unconfigured" ? "Not checked — backend unreachable." : ebayCreds === "operational" ? "Configured on the backend." : "Backend reachable but missing eBay credentials." },
    ],
  });
}
