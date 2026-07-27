"use client";

import type { GenerationResult, GenerationState } from "@/lib/useGenerationStream";
import ActivityTimeline from "./ActivityTimeline";
import { IconCheck, IconDownload } from "@/components/Icons";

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
    <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-card-section">
        <div className="lj-result-head">
          <span className="lj-result-check"><IconCheck /></span>
          <div>
            <div className="lj-result-title">Export complete</div>
            <div className="lj-result-sub">
              {result.rows} listing{result.rows === 1 ? "" : "s"} built for &ldquo;{result.keyword}&rdquo; from {result.supplier}.
            </div>
          </div>
        </div>
      </div>

      <div className="lj-card-section" style={{ padding: 0 }}>
        <div className="lj-stat-strip">
          {stats.map((s) => (
            <div key={s.label} className="lj-strip-item">
              <span
                className="lj-strip-num"
                style={{ color: s.tone === "warn" ? "var(--lj-warn)" : s.tone === "err" ? "var(--lj-err)" : undefined }}
              >
                {s.value}
              </span>
              <span className="lj-strip-label">{s.label}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="lj-card-section">
        <div className={`lj-banner ${readyToUpload ? "lj-banner-ok" : "lj-banner-err"}`} style={{ marginBottom: 0 }}>
          <span className="lj-banner-dot" />
          <div className="lj-banner-body">
            {readyToUpload ? (
              <>
                <strong>Ready for eBay upload.</strong> This batch passed validation — review the
                listings below and edit any titles first, then download and upload the eBay CSV to{" "}
                <a href="https://www.ebay.com/sh/reports/uploads" target="_blank" rel="noreferrer" className="lj-link">
                  ebay.com/sh/reports/uploads
                </a>. Keep the tracking CSV for your records.
              </>
            ) : (
              <>
                <strong>Not upload-ready yet.</strong> {validation?.critical_count} critical issue
                {validation?.critical_count === 1 ? "" : "s"} would likely cause eBay to reject some rows — review
                the readiness report below before uploading.
              </>
            )}
          </div>
        </div>
      </div>

      <div className="lj-card-foot">
        <button className="lj-btn lj-btn-primary" onClick={onDownloadEbay}>
          <IconDownload /> Download eBay CSV
        </button>
        <button className="lj-btn lj-btn-outline" onClick={onDownloadTracking}>
          Download tracking CSV
        </button>
      </div>

      <div className="lj-card-section">
        <ActivityTimeline state={state} />
      </div>
    </div>
  );
}
