"use client";

import { STAGE_ORDER, type GenerationState } from "@/lib/useGenerationStream";

function fmtTime(ms: number): string {
  return new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function fmtDuration(ms: number): string {
  const s = ms / 1000;
  return s < 1 ? `${Math.round(ms)}ms` : `${s.toFixed(1)}s`;
}

export default function ActivityTimeline({ state }: { state: GenerationState }) {
  const entries = STAGE_ORDER
    .map(({ key, label }) => ({ key, label, ts: state.stageTimestamps[key] }))
    .filter((e) => e.ts?.done);

  if (entries.length === 0) return null;

  return (
    <div className="pipeline-activity">
      <p className="text-caption" style={{ marginBottom: "0.4rem" }}>Activity timeline</p>
      <ul>
        {entries.map((e) => (
          <li key={e.key}>
            <span className="pipeline-activity-dot" />
            <span className="pipeline-activity-label">{e.label}</span>
            <span className="pipeline-activity-time mono">
              {fmtTime(e.ts!.done!)}
              {e.ts!.start != null && ` · ${fmtDuration(e.ts!.done! - e.ts!.start)}`}
            </span>
          </li>
        ))}
        {state.finishedAt && (
          <li>
            <span className="pipeline-activity-dot pipeline-activity-dot-final" />
            <span className="pipeline-activity-label">CSV exported</span>
            <span className="pipeline-activity-time mono">{fmtTime(state.finishedAt)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
