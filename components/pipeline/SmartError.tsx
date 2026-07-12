"use client";

import type { SmartErrorInfo } from "@/lib/useGenerationStream";

// Turns a raw backend error into "what happened / likely reason / is your
// data safe / how to fix it" instead of a bare "Error" string. The backend
// already writes customer-safe messages (see server.py), so `explain()`
// mostly just classifies by status code to add the safety/next-step framing
// the message itself doesn't carry.
function explain(info: SmartErrorInfo): { reason: string; safe: string; fix: string } {
  const { statusCode } = info;
  if (statusCode === 0) {
    return {
      reason: "Your browser lost its connection to ListJet — a dropped wifi signal, a sleeping laptop, or a network hiccup mid-run.",
      safe: "Nothing was charged against your plan — any quota reserved for this run is refunded automatically.",
      fix: "Check your connection and click Retry. If it was mid-generation, the run restarts from scratch.",
    };
  }
  if (statusCode === 401) {
    return {
      reason: "Your login session expired.",
      safe: "No listings were generated and no quota was used.",
      fix: "Log in again, then retry.",
    };
  }
  if (statusCode === 403) {
    return {
      reason: "You've reached a usage limit on your current plan.",
      safe: "Nothing was lost — this only blocks starting a new run.",
      fix: "Wait for your limit to reset, or upgrade your plan for more monthly/daily listings.",
    };
  }
  if (statusCode === 409) {
    return {
      reason: "Another generation is already running on your account.",
      safe: "No data was lost — this is just a safety check to stop the same batch from running twice.",
      fix: "Wait for the other run to finish, then retry.",
    };
  }
  if (statusCode === 422) {
    return {
      reason: "Something about your search or item numbers couldn't be processed as entered.",
      safe: "No listings were generated and no quota was used.",
      fix: "Check the setup — seller username, keyword, location format, or item numbers — and retry.",
    };
  }
  if (statusCode === 429) {
    return {
      reason: "eBay's API rate limit was hit for the day — this is an eBay-side cap shared across all ListJet users, not something you did.",
      safe: "Nothing was lost — no listings were generated for this attempt.",
      fix: "Try again after the limit resets (usually within a few hours), or contact support if this persists.",
    };
  }
  if (statusCode === 503) {
    return {
      reason: "The listing service is temporarily unavailable — usually a brief hiccup talking to eBay's servers.",
      safe: "Nothing was lost — no listings were generated for this attempt.",
      fix: "Wait a minute and click Retry.",
    };
  }
  if (statusCode === 504) {
    return {
      reason: "The run took longer than the server allows, usually because a large batch was requested.",
      safe: "Any quota reserved for this run is refunded automatically.",
      fix: "Retry with fewer items per run, or split a large search into smaller batches.",
    };
  }
  return {
    reason: "An unexpected error occurred on the server.",
    safe: "No listings were generated for this attempt.",
    fix: "Retry — if this keeps happening, contact support with the time this occurred.",
  };
}

export default function SmartError({ info, onRetry }: { info: SmartErrorInfo; onRetry?: () => void }) {
  const { reason, safe, fix } = explain(info);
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
      {onRetry && (
        <div className="lj-card-foot">
          <button type="button" className="lj-btn lj-btn-primary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
