"use client";

import { useState } from "react";
import type { ValidationReport } from "@/lib/useGenerationStream";
import Tooltip from "@/components/Tooltip";

const CATEGORY_LABELS: Record<string, string> = {
  required_fields: "Required fields",
  titles: "Titles",
  brand_mpn: "Brand & MPN",
  item_specifics: "Item specifics",
  category: "Categories",
  pricing: "Pricing",
  duplicates: "Duplicate SKUs",
  images: "Images",
  html: "HTML validity",
  policies: "Shipping & returns",
  csv_structure: "CSV structure",
};

const CATEGORY_ORDER = [
  "required_fields", "titles", "brand_mpn", "item_specifics", "category",
  "pricing", "duplicates", "images", "html", "policies", "csv_structure",
];

function scoreLabel(score: number): string {
  if (score >= 90) return "Excellent";
  if (score >= 70) return "Good";
  if (score >= 40) return "Needs attention";
  return "Not ready";
}

function scoreColor(score: number): string {
  if (score >= 90) return "var(--lj-ok)";
  if (score >= 70) return "var(--lj-warn)";
  return "var(--lj-err)";
}

function ScoreRing({ score }: { score: number }) {
  const r = 25;
  const c = 2 * Math.PI * r;
  const color = scoreColor(score);
  return (
    <div className="lj-score" role="img" aria-label={`Upload readiness score ${score} out of 100`}>
      <svg width="56" height="56" viewBox="0 0 56 56" fill="none" aria-hidden>
        <circle cx="28" cy="28" r={r} stroke="var(--lj-inset)" strokeWidth="3.5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          stroke={color}
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.max(0, Math.min(100, score)) / 100)}
          style={{ transition: "stroke-dashoffset 700ms cubic-bezier(0.16,1,0.3,1)" }}
        />
      </svg>
      <span className="lj-score-num" style={{ color }}>{score}</span>
    </div>
  );
}

export default function ValidationPanel({
  validation,
  onNavigateToRow,
}: {
  validation: ValidationReport;
  onNavigateToRow?: (row: number) => void;
}) {
  const [expandedCategory, setExpandedCategory] = useState<string | null>(
    validation.critical_count > 0 ? "critical" : null
  );
  const [showAll, setShowAll] = useState(false);

  const critical = validation.issues.filter((i) => i.severity === "critical");
  const warnings = validation.issues.filter((i) => i.severity === "warning");
  const visibleWarnings = showAll ? warnings : warnings.slice(0, 8);

  return (
    <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-card-section" style={{ display: "flex", alignItems: "center", gap: "var(--lj-s4)" }}>
        <ScoreRing score={validation.score} />
        <div>
          <div className="lj-result-title">
            Upload readiness: <span style={{ color: scoreColor(validation.score) }}>{scoreLabel(validation.score)}</span>
          </div>
          <div className="lj-result-sub">
            {validation.critical_count === 0
              ? "No critical errors — this CSV is safe to export."
              : `${validation.critical_count} critical issue${validation.critical_count === 1 ? "" : "s"} must be fixed before export.`}
            {validation.warning_count > 0 && ` ${validation.warning_count} warning${validation.warning_count === 1 ? "" : "s"} — export is still allowed.`}
          </div>
        </div>
      </div>

      <div className="lj-card-section">
        <div className="lj-label" style={{ display: "flex", alignItems: "center", gap: "var(--lj-s1)", marginBottom: "var(--lj-s3)" }}>
          Checks
          <Tooltip label="Validation checks">
            Each category reflects the worst issue found in that area — green
            means no problems, yellow means warnings you can review later, red
            means something will block your export.
          </Tooltip>
        </div>
        <div className="lj-health-grid">
          {CATEGORY_ORDER.filter((c) => validation.health[c]).map((cat) => (
            <div key={cat} className={`lj-health-cell ${validation.health[cat]}`}>
              <span className="lj-health-dot" />
              {CATEGORY_LABELS[cat] ?? cat}
            </div>
          ))}
        </div>
      </div>

      {(critical.length > 0 || warnings.length > 0) && (
        <div className="lj-card-section">
          {critical.length > 0 && (
            <>
              <button
                type="button"
                className="lj-run-detail-toggle"
                style={{ padding: 0 }}
                onClick={() => setExpandedCategory(expandedCategory === "critical" ? null : "critical")}
              >
                {expandedCategory === "critical" ? "Hide" : "View"} {critical.length} critical issue{critical.length === 1 ? "" : "s"}
              </button>
              {expandedCategory === "critical" && (
                <ul className="lj-issues">
                  {critical.map((issue) => (
                    <IssueRow key={issue.id} issue={issue} onNavigateToRow={onNavigateToRow} />
                  ))}
                </ul>
              )}
            </>
          )}

          {warnings.length > 0 && (
            <>
              <button
                type="button"
                className="lj-run-detail-toggle"
                style={{ padding: 0, marginTop: critical.length > 0 ? "var(--lj-s2)" : 0, display: "block" }}
                onClick={() => setExpandedCategory(expandedCategory === "warnings" ? null : "warnings")}
              >
                {expandedCategory === "warnings" ? "Hide" : "View"} {warnings.length} warning{warnings.length === 1 ? "" : "s"}
              </button>
              {expandedCategory === "warnings" && (
                <>
                  <ul className="lj-issues">
                    {visibleWarnings.map((issue) => (
                      <IssueRow key={issue.id} issue={issue} onNavigateToRow={onNavigateToRow} />
                    ))}
                  </ul>
                  {warnings.length > 8 && (
                    <button type="button" className="lj-run-detail-toggle" style={{ padding: "var(--lj-s2) 0 0" }} onClick={() => setShowAll((s) => !s)}>
                      {showAll ? "Show fewer" : `Show all ${warnings.length}`}
                    </button>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function IssueRow({
  issue,
  onNavigateToRow,
}: {
  issue: ValidationReport["issues"][number];
  onNavigateToRow?: (row: number) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className={`lj-issue ${issue.severity}`}>
      <button type="button" className="lj-issue-head" onClick={() => setOpen((o) => !o)}>
        <span className="lj-issue-sev" />
        <span className="lj-issue-title">{issue.title}</span>
        {issue.row_index != null && <span className="lj-issue-row-badge">Row {issue.row_index}</span>}
      </button>
      {open && (
        <div className="lj-issue-detail">
          <p><strong>What happened:</strong> {issue.what}</p>
          <p><strong>Why it matters:</strong> {issue.why}</p>
          <p><strong>How to fix it:</strong> {issue.fix}</p>
          {issue.row_index != null && onNavigateToRow && (
            <button
              type="button"
              className="lj-btn lj-btn-outline lj-btn-sm"
              style={{ marginTop: "var(--lj-s1)" }}
              onClick={() => onNavigateToRow(issue.row_index as number)}
            >
              Go to this listing
            </button>
          )}
        </div>
      )}
    </li>
  );
}
