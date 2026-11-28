"use client";

import { describeError } from "@/lib/error-presentation";
import type { SmartErrorInfo } from "@/lib/useGenerationStream";

// Turns a raw backend error into "what happened / likely reason / is your
// data safe / how to fix it" instead of a bare "Error" string. The backend
// already writes customer-safe messages (see server.py), so `explain()`
// mostly just classifies by status code to add the safety/next-step framing
// the message itself doesn't carry.
export default function SmartError({ info, onRetry, onCheckStatus }: { info: SmartErrorInfo; onRetry?: () => void; onCheckStatus?: () => void }) {
  const { reason, safe, fix } = describeError(info);
  const rows: { k: string; v: string }[] = [
    { k: "What happened", v: info.message },
    { k: "Likely reason", v: reason },
    { k: "Is your data safe?", v: safe },
    { k: "How to fix it", v: fix },
  ];
  return (
    <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-card-head">
        <span className="lj-status-dot down" aria-hidden />
        <h2 className="lj-h2">Generation didn&apos;t complete</h2>
      </div>
      <div className="lj-card-section">
        <dl style={{ display: "grid", gridTemplateColumns: "max-content 1fr", gap: "var(--lj-s2) var(--lj-s4)", margin: 0 }}>
          {rows.map((r) => (
            <div key={r.k} style={{ display: "contents" }}>
              <dt className="lj-label" style={{ paddingTop: 2 }}>{r.k}</dt>
              <dd className="lj-body" style={{ margin: 0, lineHeight: 1.55 }}>{r.v}</dd>
            </div>
          ))}
        </dl>
      </div>
      {onCheckStatus && (
        <div className="lj-card-foot"><button type="button" className="lj-btn lj-btn-primary" onClick={onCheckStatus}>Check job status</button></div>
      )}
      {onRetry && !onCheckStatus && (
        <div className="lj-card-foot">
          <button type="button" className="lj-btn lj-btn-primary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
