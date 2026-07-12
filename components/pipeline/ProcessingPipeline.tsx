"use client";

import { useEffect, useState } from "react";
import { STAGE_ORDER, type GenerationState, type StageName } from "@/lib/useGenerationStream";
import LiveCounter from "@/components/LiveCounter";

function StageIcon({ status }: { status: "pending" | "active" | "done" }) {
  if (status === "done") {
    return (
      <svg className="check-draw" viewBox="0 0 24 24" fill="none" aria-hidden>
        <circle cx="12" cy="12" r="10" />
        <path d="M7.5 12.5l3 3 6-6.5" />
      </svg>
    );
  }
  if (status === "active") {
    // A real progress indicator (filled dot + expanding ring), tied to
    // this specific stage — not a generic decorative spinner.
    return <span className="pipeline-active-ico" aria-hidden />;
  }
  return <span className="pipeline-dot" aria-hidden />;
}

function useElapsed(startedAt: number | null, running: boolean) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [running]);
  if (!startedAt) return 0;
  return Math.max(0, now - startedAt);
}

function formatEta(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s <= 0) return "just a moment";
  if (s < 60) return `${s} second${s === 1 ? "" : "s"}`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m} minute${m === 1 ? "" : "s"}${r ? ` ${r} second${r === 1 ? "" : "s"}` : ""}`;
}

const STAT_DEFS: { key: keyof GenerationState["stats"]; label: string }[] = [
  { key: "rowsProcessed", label: "Rows processed" },
  { key: "titlesGenerated", label: "Titles generated" },
  { key: "descriptionsGenerated", label: "Descriptions" },
  { key: "imagesValidated", label: "Images validated" },
  { key: "warningsFound", label: "Warnings" },
  { key: "errorsFound", label: "Errors" },
];

export default function ProcessingPipeline({ state }: { state: GenerationState }) {
  const elapsed = useElapsed(state.startedAt, state.running);
  const [logOpen, setLogOpen] = useState<Record<string, boolean>>({});

  const pct = state.itemTotal > 0 ? Math.min(100, Math.round((state.itemIndex / state.itemTotal) * 100)) : 0;
  const etaMs = (() => {
    if (!state.itemTotal || !state.itemIndex || !state.startedAt) return null;
    const rate = elapsed / state.itemIndex; // ms per item
    const remaining = Math.max(0, state.itemTotal - state.itemIndex);
    return rate * remaining;
  })();

  const currentItem = state.itemLog[state.itemLog.length - 1];

  return (
    <div className="pipeline card card-bordered">
      <ol className="pipeline-stages">
        {STAGE_ORDER.map(({ key, label }) => {
          const status = state.stages[key];
          const isGenerating = key === "generating";
          return (
            <li key={key} className={`pipeline-stage pipeline-stage-${status}`}>
              <div className="pipeline-stage-row">
                <StageIcon status={status} />
                <span className="pipeline-stage-label">{label}</span>
                {status === "active" && isGenerating && state.itemTotal > 0 && (
                  <span className="pipeline-stage-meta mono">
                    {state.itemIndex} / {state.itemTotal}
                  </span>
                )}
              </div>

              {status === "active" && isGenerating && state.itemTotal > 0 && (
                <div className="pipeline-progress-block">
                  <div className="pipeline-progress-bar">
                    <div className="pipeline-progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="pipeline-progress-meta">
                    <span className="mono">{pct}%</span>
                    {etaMs !== null && <span>Est. time remaining: <span className="mono">{formatEta(etaMs)}</span></span>}
                  </div>
                  {/* Current operation is always visible during an active run —
                      no dead air while the user waits. */}
                  <p className="pipeline-current-op">
                    {currentItem ? (
                      <>
                        {currentItem.status === "fetching" && `Fetching details for “${currentItem.title || currentItem.item_id}”…`}
                        {currentItem.status === "built" && `Built listing for “${currentItem.title}” — $${(currentItem.price ?? 0).toFixed(2)}`}
                        {currentItem.status === "skipped" && `Skipped item ${currentItem.item_id}: ${currentItem.reason}`}
                      </>
                    ) : (
                      "Starting…"
                    )}
                  </p>
                </div>
              )}

              {status === "done" && (
                <button
                  type="button"
                  className="pipeline-log-toggle"
                  onClick={() => setLogOpen((o) => ({ ...o, [key]: !o[key] }))}
                >
                  {logOpen[key] ? "Hide details" : "View details"}
                </button>
              )}

              {status === "done" && logOpen[key] && (
                <StageDetails stage={key} state={state} />
              )}
            </li>
          );
        })}
      </ol>

      <div className="stat-strip pipeline-stat-strip">
        {STAT_DEFS.map((d) => (
          <div key={d.key} className="stat-strip-item">
            <span className="stat-strip-num mono"><LiveCounter value={state.stats[d.key]} /></span>
            <span className="stat-strip-label">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function StageDetails({ stage, state }: { stage: StageName; state: GenerationState }) {
  if (stage === "generating") {
    const built = state.itemLog.filter((i) => i.status === "built").length;
    const skipped = state.itemLog.filter((i) => i.status === "skipped").length;
    return (
      <div className="pipeline-log">
        <p>Processed {state.itemLog.length} item(s) — {built} built, {skipped} skipped.</p>
        {skipped > 0 && (
          <ul>
            {state.itemLog.filter((i) => i.status === "skipped").slice(0, 20).map((i) => (
              <li key={`${i.item_id}-${i.index}`}>
                <strong>{i.item_id}</strong> — {i.reason}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  if (stage === "validating") {
    return (
      <div className="pipeline-log">
        <p>
          {state.stats.errorsFound} critical issue{state.stats.errorsFound === 1 ? "" : "s"}, {state.stats.warningsFound} warning{state.stats.warningsFound === 1 ? "" : "s"} found.
          Full breakdown is in the Project Health panel below once export finishes.
        </p>
      </div>
    );
  }
  if (stage === "searching") {
    return (
      <div className="pipeline-log">
        <p>Found {state.itemTotal} item(s) to process after removing anything already listed.</p>
      </div>
    );
  }
  return (
    <div className="pipeline-log">
      <p>Done.</p>
    </div>
  );
}
