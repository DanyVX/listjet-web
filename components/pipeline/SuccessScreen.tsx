"use client";

import type { GenerationResult, GenerationState } from "@/lib/useGenerationStream";
import { getExportEligibility } from "@/lib/export-eligibility";
import { formatStoreCurrency } from "@/lib/currency";
import { useStore } from "@/lib/StoreContext";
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
  exported,
  editedCount,
  titleEdits,
  onGenerateCsv,
  onDownloadEbay,
  onDownloadTracking,
}: {
  result: GenerationResult;
  state: GenerationState;
  /** False until the user explicitly commits the batch via "Generate CSV". */
  exported: boolean;
  /** How many titles have been edited in the review table, for the CTA hint. */
  editedCount: number;
  titleEdits: Record<string, string>;
  onGenerateCsv: () => void;
  onDownloadEbay: () => void;
  onDownloadTracking: () => void;
}) {
  const validation = result.validation;
  const genTime = state.startedAt && state.finishedAt ? state.finishedAt - state.startedAt : null;
  const eligibility = getExportEligibility(validation, titleEdits);
  const readyToUpload = eligibility.canExport;
  const { currentStore } = useStore();

  const stats: { value: string; label: string; tone?: "warn" | "err" }[] = [
    { value: String(result.rows ?? 0), label: "Listings" },
    { value: validation ? String(validation.warning_count) : "—", label: "Warnings", tone: (validation?.warning_count ?? 0) > 0 ? "warn" : undefined },
    { value: validation ? String(validation.critical_count) : "—", label: "Critical", tone: (validation?.critical_count ?? 0) > 0 ? "err" : undefined },
    // Before export the CSV hasn't been committed yet, so quoting a byte
    // size would be claiming a file exists that the user hasn't asked for.
    ...(exported
      ? [{ value: fmtBytes(result.ebay_csv?.size_bytes), label: "CSV size" }]
      : []),
    { value: genTime !== null ? fmtDuration(genTime) : "—", label: "Gen. time" },
    { value: formatStoreCurrency(result.total_value ?? 0, currentStore?.currency ?? "USD"), label: "Total value" },
  ];

  return (
    <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-card-section">
        <div className="lj-result-head">
          <span className="lj-result-check"><IconCheck /></span>
          <div>
            <div className="lj-result-title">
              {exported ? "CSV ready to download" : "Preview ready — review before exporting"}
            </div>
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
            {!readyToUpload ? (
              <>
                <strong>{eligibility.status === "not_checked" ? "Validation not checked." : "Not upload-ready yet."}</strong> {eligibility.reason}
              </>
            ) : exported ? (
              <>
                <strong>Ready for eBay upload.</strong> Upload the eBay CSV to{" "}
                <a href="https://www.ebay.com/sh/reports/uploads" target="_blank" rel="noreferrer" className="lj-link">
                  ebay.com/sh/reports/uploads
                </a>. Keep the tracking CSV for your records. Titles below stay editable — any
                further edit is picked up the next time you download.
              </>
            ) : (
              <>
                <strong>Nothing has been exported yet.</strong> Review the listings below — titles are
                editable, and the character count shows eBay&apos;s 80-character limit. When you&apos;re
                happy, press <strong>Generate CSV</strong> to build the file from exactly what you see.
              </>
            )}
          </div>
        </div>
      </div>

      <div className="lj-card-foot">
        {exported ? (
          <>
            <button className="lj-btn lj-btn-primary" onClick={onDownloadEbay} disabled={!eligibility.canExport} aria-disabled={!eligibility.canExport}>
              <IconDownload /> Download eBay CSV
            </button>
            <button className="lj-btn lj-btn-outline" onClick={onDownloadTracking} disabled={!eligibility.canExport} aria-disabled={!eligibility.canExport}>
              Download tracking CSV
            </button>
          </>
        ) : (
          <>
            <button className="lj-btn lj-btn-primary" onClick={onGenerateCsv} disabled={!eligibility.canExport} aria-disabled={!eligibility.canExport} aria-describedby="export-eligibility">
              Generate CSV
            </button>
            <span id="export-eligibility" className="lj-caption">
              {!eligibility.canExport ? eligibility.reason : editedCount > 0
                ? `${editedCount} title${editedCount === 1 ? "" : "s"} edited — the CSV will use your edits.`
                : "Builds the file from the listings below, including any edits you make."}
            </span>
          </>
        )}
      </div>

      <div className="lj-card-section">
        <ActivityTimeline state={state} />
      </div>
    </div>
  );
}
