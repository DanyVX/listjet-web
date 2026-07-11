"use client";

import { useEffect } from "react";

// Last-resort boundary — catches errors thrown by the root layout itself
// (where app/error.tsx can't help, since it renders inside that layout).
// Must render its own <html>/<body>; kept dependency-free and inline-styled
// since it may run when nothing else in the app can be trusted to load.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Unhandled root error", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#0B0B0D", color: "#F2F2F3" }}>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: "2rem" }}>
          <div>
            <h1 style={{ fontSize: "1.5rem", marginBottom: "0.75rem" }}>ListJet hit an unexpected error</h1>
            <p style={{ color: "#9A9AA2", marginBottom: "1.5rem" }}>
              Please try again. If this keeps happening, refresh the page or come back shortly.
            </p>
            <button
              onClick={() => reset()}
              style={{
                background: "#F2F2F3", color: "#0B0B0D", border: "none",
                borderRadius: "8px", padding: "0.75rem 1.5rem", fontSize: "0.95rem",
                fontWeight: 600, cursor: "pointer",
              }}
            >
              Try again
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
