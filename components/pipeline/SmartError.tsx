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
      fix: "Check the details on the left — seller username, keyword, location format, or item numbers — and retry.",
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
  return (
    <div className="smart-error card card-bordered">
      <div className="smart-error-head">
        <svg className="check-draw error" viewBox="0 0 24 24" fill="none" aria-hidden>
          <circle cx="12" cy="12" r="10" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </svg>
        <h3>Generation didn&apos;t complete</h3>
      </div>
      <dl className="smart-error-body">
        <dt>What happened</dt>
        <dd>{info.message}</dd>
        <dt>Likely reason</dt>
        <dd>{reason}</dd>
        <dt>Is your data safe?</dt>
        <dd>{safe}</dd>
        <dt>How to fix it</dt>
        <dd>{fix}</dd>
      </dl>
      {onRetry && (
        <div className="smart-error-actions">
          <button type="button" className="btn btn-primary" onClick={onRetry}>
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
