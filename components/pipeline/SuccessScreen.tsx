"use client";

import type { GenerationResult, GenerationState } from "@/lib/useGenerationStream";
import ActivityTimeline from "./ActivityTimeline";

function fmtBytes(bytes: number | null | undefined): string {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

function fmtDuration(ms: number): string {
  const s = ms / 1000;
  if (s < 60) return `${s.toFixed(1)}s`;
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return `${m}m ${r}s`;
}

export default function SuccessScreen({
  result,
  state,
  onDownloadEbay,
  onDownloadTracking,
}: {
  result: GenerationResult;
  state: GenerationState;
  onDownloadEbay: () => void;
  onDownloadTracking: () => void;
}) {
  const validation = result.validation;
  const genTime = state.startedAt && state.finishedAt ? state.finishedAt - state.startedAt : null;
  const readyToUpload = !validation || validation.can_export;

  const stats: { value: string; label: string; tone?: "warn" | "err" }[] = [
    { value: String(result.rows ?? 0), label: "Listings" },
    { value: String(validation?.warning_count ?? 0), label: "Warnings", tone: (validation?.warning_count ?? 0) > 0 ? "warn" : undefined },
    { value: String(validation?.critical_count ?? 0), label: "Critical", tone: (validation?.critical_count ?? 0) > 0 ? "err" : undefined },
    { value: fmtBytes(result.ebay_csv?.size_bytes), label: "CSV size" },
    { value: genTime !== null ? fmtDuration(genTime) : "—", label: "Gen. time" },
    { value: `$${(result.total_value ?? 0).toLocaleString()}`, label: "Total value" },
  ];

  return (
    <div className="success-screen">
      <div className="success-header">
        <svg className="success-check" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="10" />
          <path d="M7.5 12.5l3 3 6-6.5" />
        </svg>
        <div>
          <h2 className="success-title">Export complete</h2>
          <p className="success-sub">
            {result.rows} listing{result.rows === 1 ? "" : "s"} built for &ldquo;{result.keyword}&rdquo; from {result.supplier}.
          </p>
        </div>
      </div>

      <div className="success-section" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <div className="stat-strip success-stat-strip">
          {stats.map((s) => (
            <div key={s.label} className="stat-strip-item">
              <span
                className="stat-strip-num mono"
                style={{ color: s.tone === "warn" ? "var(--warning)" : s.tone === "err" ? "var(--error)" : undefined }}
              >
                {s.value}
              </span>
              <span className="stat-strip-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="success-section">
        <div className={`upload-ready-banner ${readyToUpload ? "ready" : "blocked"}`}>
          {readyToUpload ? (
            <>
              <strong>Ready for eBay upload.</strong> This CSV passed validation — go to{" "}
              <a href="https://www.ebay.com/sh/reports/uploads" target="_blank" rel="noreferrer">
                ebay.com/sh/reports/uploads
              </a>{" "}
              and upload the eBay CSV. Keep the tracking CSV for your records.
            </>
          ) : (
            <>
              <strong>Not upload-ready yet.</strong> {validation?.critical_count} critical issue
              {validation?.critical_count === 1 ? "" : "s"} would likely cause eBay to reject some rows — review
              the Project Health panel below before uploading.
            </>
          )}
        </div>
      </div>

      <div className="success-actions">
        <button className="btn btn-primary btn-lg" onClick={onDownloadEbay}>
          Download eBay CSV
        </button>
        <button className="btn btn-secondary btn-lg" onClick={onDownloadTracking}>
          Download tracking CSV
        </button>
      </div>

      <div className="success-section">
        <ActivityTimeline state={state} />
      </div>
    </div>
  );
}
