"use client";

/**
 * Thin wrapper over Plausible's `window.plausible` queue.
 *
 * Wrapped rather than called directly so that:
 *   - call sites don't each guard for the script not being loaded (ad
 *     blockers stop it for a meaningful share of visitors, and an
 *     undefined-is-not-a-function there would break real UI).
 *   - the whole thing is inert without NEXT_PUBLIC_PLAUSIBLE_DOMAIN, so
 *     local dev and preview deploys never pollute production numbers.
 *   - event names live in one place. Plausible charges nothing per event
 *     but a typo'd name is a goal that silently never fires.
 *
 * Deliberately no user IDs, emails, or item data — Plausible is
 * cookieless and we keep it that way. Props are counts and plan names.
 */

type PlausibleFn = (event: string, opts?: { props?: Record<string, string | number | boolean> }) => void;

declare global {
  interface Window {
    plausible?: PlausibleFn & { q?: unknown[] };
  }
}

/** Every event ListJet emits. Add here, not at the call site. */
export type AnalyticsEvent =
  | "signup_started"
  | "signup_completed"
  | "store_created"
  | "generation_started"
  | "generation_completed"
  | "generation_failed"
  | "csv_prepared"
  | "csv_downloaded"
  | "checkout_started"
  | "upgrade_completed"
  | "limit_hit";

export function track(
  event: AnalyticsEvent,
  props?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    // The Plausible snippet defines window.plausible as a queue-pushing
    // stub before the script itself loads, so calling early is safe — but
    // if the script was blocked entirely there's no stub at all.
    window.plausible?.(event, props ? { props } : undefined);
  } catch {
    // Analytics must never be able to break a user flow.
  }
}
