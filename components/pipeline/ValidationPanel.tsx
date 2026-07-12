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
  if (score >= 90) return "var(--success)";
  if (score >= 70) return "var(--warning)";
  return "var(--error)";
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
    <div className="validation-panel card card-bordered">
      <div className="validation-header">
        <div className="readiness-score" style={{ borderColor: scoreColor(validation.score) }}>
          <span className="readiness-score-num mono" style={{ color: scoreColor(validation.score) }}>
            {validation.score}
          </span>
          <span className="readiness-score-max">/100</span>
        </div>
        <div>
          <p className="validation-title">
            Upload Readiness: <strong style={{ color: scoreColor(validation.score) }}>{scoreLabel(validation.score)}</strong>
          </p>
          <p className="validation-sub">
            {validation.critical_count === 0
              ? "No critical errors — this CSV is safe to export."
              : `${validation.critical_count} critical issue${validation.critical_count === 1 ? "" : "s"} must be fixed before export.`}
            {validation.warning_count > 0 && ` ${validation.warning_count} warning${validation.warning_count === 1 ? "" : "s"} — export is still allowed.`}
          </p>
        </div>
      </div>

      <div className="validation-section">
        <p className="text-caption" style={{ marginBottom: "0.65rem" }}>
          Project health{" "}
          <Tooltip label="Project health">
            Each category reflects the worst issue found in that area — green
            means no problems, yellow means warnings you can review later, red
            means something will block your export.
          </Tooltip>
        </p>
        <div className="health-grid">
          {CATEGORY_ORDER.filter((c) => validation.health[c]).map((cat) => (
            <div key={cat} className={`health-card health-${validation.health[cat]}`}>
              <span className="health-dot" />
              {CATEGORY_LABELS[cat] ?? cat}
            </div>
          ))}
        </div>
      </div>

      {(critical.length > 0 || warnings.length > 0) && (
        <div className="validation-section">
          {critical.length > 0 && (
            <>
              <button
                type="button"
                className="pipeline-log-toggle"
                style={{ paddingLeft: 0 }}
                onClick={() => setExpandedCategory(expandedCategory === "critical" ? null : "critical")}
              >
                {expandedCategory === "critical" ? "Hide" : "View"} {critical.length} critical issue{critical.length === 1 ? "" : "s"}
              </button>
              {expandedCategory === "critical" && (
                <ul className="issue-list">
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
                className="pipeline-log-toggle"
                style={{ paddingLeft: 0, marginTop: critical.length > 0 ? "0.5rem" : 0 }}
                onClick={() => setExpandedCategory(expandedCategory === "warnings" ? null : "warnings")}
              >
                {expandedCategory === "warnings" ? "Hide" : "View"} {warnings.length} warning{warnings.length === 1 ? "" : "s"}
              </button>
              {expandedCategory === "warnings" && (
                <>
                  <ul className="issue-list">
                    {visibleWarnings.map((issue) => (
                      <IssueRow key={issue.id} issue={issue} onNavigateToRow={onNavigateToRow} />
                    ))}
                  </ul>
                  {warnings.length > 8 && (
                    <button type="button" className="pipeline-log-toggle" style={{ paddingLeft: 0 }} onClick={() => setShowAll((s) => !s)}>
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
    <li className={`issue-row issue-${issue.severity}`}>
      <button type="button" className="issue-row-head" onClick={() => setOpen((o) => !o)}>
        <span className="issue-severity-dot" />
        <span className="issue-title">{issue.title}</span>
        {issue.row_index != null && <span className="issue-row-badge mono">Row {issue.row_index}</span>}
      </button>
      {open && (
        <div className="issue-detail">
          <p><strong>What happened:</strong> {issue.what}</p>
          <p><strong>Why it matters:</strong> {issue.why}</p>
          <p><strong>How to fix it:</strong> {issue.fix}</p>
          {issue.row_index != null && onNavigateToRow && (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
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
