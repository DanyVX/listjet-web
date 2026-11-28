"use client";

import { formatStoreCurrency } from "@/lib/currency";
import { useStore } from "@/lib/StoreContext";

import { useEffect, useState } from "react";
import { STAGE_ORDER, type GenerationState, type StageName } from "@/lib/useGenerationStream";
import LiveCounter from "@/components/LiveCounter";
import { IconCheck } from "@/components/Icons";

function StageIcon({ status }: { status: "pending" | "active" | "done" }) {
  if (status === "done") {
    return <span className="lj-run-check" aria-hidden><IconCheck /></span>;
  }
  if (status === "active") {
    // A real progress indicator (filled dot + expanding ring), tied to
    // this specific stage — not a generic decorative spinner.
    return <span className="lj-pulse-dot" aria-hidden />;
  }
  return <span className="lj-run-dot" aria-hidden />;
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
  if (s <= 0) return "a moment";
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}m${r ? ` ${r}s` : ""}`;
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
  const { currentStore } = useStore();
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
    <div className="lj-card">
      <ol className="lj-run-stages">
        {STAGE_ORDER.map(({ key, label }) => {
          const status = state.stages[key];
          const isGenerating = key === "generating";
          return (
            <li key={key} className={`lj-run-stage ${status === "active" ? "active" : status === "done" ? "done" : ""}`}>
              <div className="lj-run-stage-row">
                <StageIcon status={status} />
                <span className="lj-run-stage-label">{label}</span>
                {status === "active" && isGenerating && state.itemTotal > 0 && (
                  <span className="lj-run-stage-meta">
                    {state.itemIndex} / {state.itemTotal}
                  </span>
                )}
              </div>

              {status === "active" && isGenerating && state.itemTotal > 0 && (
                <div className="lj-run-progress">
                  <div className="lj-meter">
                    <span style={{ width: `${pct}%` }} />
                  </div>
                  <div className="lj-run-progress-meta">
                    <span>{pct}%</span>
                    {etaMs !== null && <span>~{formatEta(etaMs)} left</span>}
                  </div>
                  {/* Current operation is always visible during an active run —
                      no dead air while the user waits. */}
                  <p className="lj-run-op">
                    {currentItem ? (
                      <>
                        {currentItem.status === "fetching" && `Fetching “${currentItem.title || currentItem.item_id}”`}
                        {currentItem.status === "built" && `Built “${currentItem.title}” — ${formatStoreCurrency(currentItem.price ?? 0, currentStore?.currency ?? "USD")}`}
                        {currentItem.status === "skipped" && `Skipped ${currentItem.item_id}: ${currentItem.reason}`}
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
                  className="lj-run-detail-toggle"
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

      <div className="lj-stat-strip" style={{ borderTop: "1px solid var(--lj-border-subtle)" }}>
        {STAT_DEFS.map((d) => (
          <div key={d.key} className="lj-strip-item">
            <span className="lj-strip-num"><LiveCounter value={state.stats[d.key]} /></span>
            <span className="lj-strip-label">{d.label}</span>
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
      <div className="lj-run-detail">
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
      <div className="lj-run-detail">
        <p>
          {state.stats.errorsFound} critical issue{state.stats.errorsFound === 1 ? "" : "s"}, {state.stats.warningsFound} warning{state.stats.warningsFound === 1 ? "" : "s"} found.
          The full breakdown appears in the readiness report once export finishes.
        </p>
      </div>
    );
  }
  if (stage === "searching") {
    return (
      <div className="lj-run-detail">
        <p>Found {state.itemTotal} item(s) to process after excluding previously processed items.</p>
      </div>
    );
  }
  return (
    <div className="lj-run-detail">
      <p>Done.</p>
    </div>
  );
}
