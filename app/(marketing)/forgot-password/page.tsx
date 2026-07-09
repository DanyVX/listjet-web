"use client";

import { useState } from "react";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: resetError } = await supabaseBrowser.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (resetError) throw resetError;
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container-narrow" style={{ maxWidth: 420 }}>
        <div className="card card-bordered" style={{ padding: "2rem" }}>
          <h1 className="h2" style={{ marginBottom: "0.25rem", textAlign: "center" }}>
            Reset your password
          </h1>
          <p className="sub" style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            We&apos;ll email you a link to set a new one.
          </p>

          {sent ? (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", textAlign: "center" }}>
              If an account exists for <strong>{email}</strong>, a reset link is
              on its way. Check your inbox (and spam folder).
            </p>
          ) : (
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="reset-email">Email</label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </div>

              {error && (
                <p role="alert" style={{ color: "var(--error)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={busy}
                className="btn btn-primary btn-lg"
                style={{ width: "100%", marginTop: "0.5rem" }}
              >
                {busy ? "Please wait…" : "Send reset link"}
              </button>
            </form>
          )}

          <p style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            Remembered it? <Link href="/login" style={{ color: "var(--accent)" }}>Log in</Link>
          </p>
        </div>
      </div>
    </main>
  );
}
