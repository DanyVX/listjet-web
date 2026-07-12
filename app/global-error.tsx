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
      <body style={{ margin: 0, fontFamily: "system-ui, sans-serif", background: "#081D3A", color: "#F2F5FA" }}>
        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", textAlign: "center", padding: "2rem" }}>
          <div style={{ maxWidth: 380 }}>
            <div
              style={{
                width: 48, height: 48, borderRadius: 14, margin: "0 auto 1.25rem",
                background: "rgba(212,175,55,0.16)", display: "grid", placeItems: "center",
              }}
              aria-hidden="true"
            >
              <span style={{ fontSize: "1.3rem" }}>⚠</span>
            </div>
            <h1 style={{ fontSize: "1.4rem", marginBottom: "0.6rem", fontWeight: 700 }}>ListJet hit an unexpected error</h1>
            <p style={{ color: "#B9C4D6", marginBottom: "1.75rem", fontSize: "0.92rem", lineHeight: 1.55 }}>
              The app failed to load properly. This is on our end, not
              something you did — try again, and if it keeps happening,
              reload the page from scratch.
            </p>
            <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
              <button
                onClick={() => reset()}
                style={{
                  background: "#D4AF37", color: "#081D3A", border: "none",
                  borderRadius: "999px", padding: "0.75rem 1.5rem", fontSize: "0.92rem",
                  fontWeight: 600, cursor: "pointer",
                }}
              >
                Try again
              </button>
              <button
                onClick={() => window.location.reload()}
                style={{
                  background: "transparent", color: "#F2F5FA", border: "1px solid rgba(255,255,255,0.25)",
                  borderRadius: "999px", padding: "0.75rem 1.5rem", fontSize: "0.92rem",
                  fontWeight: 600, cursor: "pointer",
                }}
              >
                Reload page
              </button>
            </div>
            {error.digest && (
              <p style={{ color: "#7C8AA3", marginTop: "1.5rem", fontSize: "0.78rem" }}>
                Error reference: {error.digest}
              </p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}
