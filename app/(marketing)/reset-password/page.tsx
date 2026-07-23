"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  // The reset email link signs the user in with a temporary recovery session.
  // Without one, this page can't change anything — point back to the request form.
  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => {
      setReady(!!data.session);
    });
    const { data: listener } = supabaseBrowser.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady(true);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: updateError } = await supabaseBrowser.auth.updateUser({ password });
      if (updateError) throw updateError;
      router.push("/dashboard");
      router.refresh();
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
            Set a new password
          </h1>
          <p className="sub" style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            Choose a new password for your account.
          </p>

          {ready ? (
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label htmlFor="new-password">New password</label>
                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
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
                {busy ? "Please wait…" : "Update password"}
              </button>
            </form>
          ) : (
            <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", textAlign: "center" }}>
              This page only works from a password-reset email link.{" "}
              <Link href="/forgot-password" style={{ color: "var(--accent)" }}>
                Request a new link
              </Link>
              .
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
