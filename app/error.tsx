"use client";

import { useEffect } from "react";
import Link from "next/link";
import { IconBolt } from "@/components/Icons";

// Route-segment error boundary. Next.js renders this in place of the page
// whenever a render/data error throws below the root layout, instead of
// leaving the user on a blank screen or the framework's raw error overlay.
// Always explains what happened and gives a concrete next step — never a
// dead end.
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled page error", error);
  }, [error]);

  return (
    <main className="state-screen">
      <div className="container-narrow">
        <div className="state-icon state-icon-error"><IconBolt /></div>
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Something went wrong</div>
        <h1 className="h1" style={{ marginBottom: "0.75rem" }}>
          <span className="hollow">This page</span> <span className="filled">hit a snag.</span>
        </h1>
        <p className="sub">
          Nothing you did caused this. Your data is untouched — retry the
          page, or head back to your workspace and pick up where you left off.
        </p>
        <div className="state-actions">
          <button onClick={() => reset()} className="btn btn-primary btn-lg">Try again</button>
          <Link href="/dashboard" className="btn btn-secondary btn-lg">Go to workspace</Link>
        </div>
        {error.digest && (
          <p className="state-hint">
            If this keeps happening, mention error <code>{error.digest}</code> when you contact us.
          </p>
        )}
      </div>
    </main>
  );
}
