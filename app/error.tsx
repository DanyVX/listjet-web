"use client";

import { useEffect } from "react";
import Link from "next/link";

// Route-segment error boundary. Next.js renders this in place of the page
// whenever a render/data error throws below the root layout, instead of
// leaving the user on a blank screen or the framework's raw error overlay.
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
    <main className="section" style={{ minHeight: "70vh", display: "grid", placeItems: "center", textAlign: "center" }}>
      <div className="container-narrow">
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Something went wrong</div>
        <h1 className="h1" style={{ marginBottom: "0.75rem" }}>
          <span className="hollow">This page</span> <span className="filled">hit a snag.</span>
        </h1>
        <p className="sub" style={{ marginBottom: "2rem" }}>
          Nothing you did caused this — try again, and if it keeps happening
          let us know what you were doing.
        </p>
        <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={() => reset()} className="btn btn-primary btn-lg">Try again</button>
          <Link href="/dashboard" className="btn btn-secondary btn-lg">Go to workspace</Link>
        </div>
      </div>
    </main>
  );
}
