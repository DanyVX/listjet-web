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
    <div>
      <div className="lj-label" style={{ marginBottom: "var(--lj-s2)" }}>Timeline</div>
      <ul className="lj-timeline">
        {entries.map((e) => (
          <li key={e.key}>
            <span className="lj-timeline-dot" />
            <span className="lj-timeline-label">{e.label}</span>
            <span className="lj-timeline-time">
              {fmtTime(e.ts!.done!)}
              {e.ts!.start != null && ` · ${fmtDuration(e.ts!.done! - e.ts!.start)}`}
            </span>
          </li>
        ))}
        {state.finishedAt && (
          <li>
            <span className="lj-timeline-dot final" />
            <span className="lj-timeline-label">CSV exported</span>
            <span className="lj-timeline-time">{fmtTime(state.finishedAt)}</span>
          </li>
        )}
      </ul>
    </div>
  );
}
