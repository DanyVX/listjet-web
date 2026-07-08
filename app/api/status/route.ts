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

  if (apiUrl) {
    try {
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/health`, {
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        api = "operational";
        apiDetail = "Backend reachable.";
        ebayCreds = data.creds ? "operational" : "down";
      } else {
        api = "degraded";
        apiDetail = `Backend responded with HTTP ${res.status}.`;
      }
    } catch {
      api = "down";
      apiDetail = "Backend did not respond within 5s.";
    }
  }

  const overall: ServiceState =
    api === "operational" && ebayCreds === "operational"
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
      { name: "eBay credentials", state: ebayCreds, detail: ebayCreds === "unconfigured" ? "Not checked — backend unreachable." : ebayCreds === "operational" ? "Configured on the backend." : "Backend reachable but missing eBay credentials." },
    ],
  });
}
