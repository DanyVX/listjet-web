"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { IconCheck, IconX, IconArrowRight } from "@/components/Icons";

/*
 * First-run walkthrough for /tool.
 *
 * Deliberately not a modal tour with an overlay and coach marks. Those
 * block the thing they're explaining, everyone dismisses them on reflex,
 * and they have to be re-authored every time the layout moves. This is a
 * checklist that sits above the form, tracks REAL state (does a store
 * exist, has a batch been generated), and disappears on its own once the
 * customer has actually done the thing — so it can't lie about progress
 * and there's nothing to keep in sync with the UI beneath it.
 *
 * Dismissal is per-user in localStorage. Not a database column: this is
 * cosmetic, and a failed write shouldn't cost a round trip or leave the
 * guide stuck on screen.
 */

const dismissKey = (userId: string) => `lj_first_run_dismissed_${userId}`;

export default function FirstRunGuide({
  userId,
  hasStore,
  hasGenerated,
}: {
  userId: string | null;
  hasStore: boolean;
  /** True once this account has completed at least one run, ever. */
  hasGenerated: boolean;
}) {
  const [dismissed, setDismissed] = useState(true); // assume hidden until we've checked storage — avoids a flash

  useEffect(() => {
    if (!userId) return;
    try {
      setDismissed(window.localStorage.getItem(dismissKey(userId)) === "1");
    } catch {
      setDismissed(false); // storage unavailable — showing it is the safer failure
    }
  }, [userId]);

  function dismiss() {
    setDismissed(true);
    if (!userId) return;
    try {
      window.localStorage.setItem(dismissKey(userId), "1");
    } catch {
      // It'll come back next visit. Not worth surfacing.
    }
  }

  // Once they've generated, the guide has served its purpose — hide it
  // without needing an explicit dismissal.
  if (dismissed || !userId || hasGenerated) return null;

  const steps = [
    {
      done: hasStore,
      title: "Create a store",
      body: "A store holds your marketplace, pricing and shipping settings, and keeps its own listing history so you never generate the same item twice.",
      action: hasStore ? null : { href: "/stores", label: "Add a store" },
    },
    {
      done: false,
      title: "Point at a supplier",
      body: "Enter a seller username and a keyword below, or paste specific eBay item numbers. Set your margin and shipping once, then save them as store defaults.",
      action: null,
    },
    {
      done: false,
      title: "Preview, then export",
      body: "You get a preview first — every title, price and photo, editable. Nothing is final until you press Generate CSV, and nothing is ever uploaded to eBay for you.",
      action: null,
    },
  ];

  return (
    <div className="lj-card" style={{ marginBottom: "var(--lj-s4)" }}>
      <div className="lj-card-head">
        <h2 className="lj-h2">First time here?</h2>
        <button
          className="lj-btn lj-btn-ghost lj-btn-sm"
          onClick={dismiss}
          aria-label="Dismiss the getting-started guide"
        >
          <IconX />
        </button>
      </div>
      <div className="lj-card-section">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s3)" }}>
          {steps.map((s, i) => (
            <div key={s.title} style={{ display: "flex", gap: "var(--lj-s3)", alignItems: "flex-start" }}>
              <span className={`lj-step-no ${s.done ? "done" : ""}`} aria-hidden="true">
                {s.done ? <IconCheck /> : i + 1}
              </span>
              <div style={{ flex: 1 }}>
                <strong style={{ fontSize: "var(--lj-fs-sm)" }}>{s.title}</strong>
                <p className="lj-caption" style={{ marginTop: 2 }}>{s.body}</p>
              </div>
              {s.action && (
                <Link href={s.action.href} className="lj-btn lj-btn-outline lj-btn-sm">
                  {s.action.label} <IconArrowRight />
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
