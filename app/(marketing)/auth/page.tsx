"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase-browser";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    try {
      if (mode === "signup") {
        const { data: signupData, error: signupError } = await supabaseBrowser.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (signupError) throw signupError;

        if (!signupData.session) {
          // Email confirmation is required — there's no session yet, so
          // redirecting to /dashboard would just bounce back to /auth.
          setNotice("Account created. Check your email to confirm it, then log in.");
          setMode("login");
          setPassword("");
          return;
        }
        setNotice("Account created — redirecting…");
      } else {
        const { error: loginError } =
          await supabaseBrowser.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
      }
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
            {mode === "login" ? "Log in" : "Create your account"}
          </h1>
          <p className="sub" style={{ textAlign: "center", marginBottom: "1.75rem" }}>
            {mode === "login"
              ? "Welcome back to ListJet."
              : "Start generating eBay listings in minutes."}
          </p>

          <form onSubmit={handleSubmit}>
            {mode === "signup" && (
              <div className="field">
                <label htmlFor="auth-name">What should we call you?</label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  required
                  maxLength={60}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="auth-email">Email</label>
              <input
                id="auth-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="auth-password">Password</label>
              <input
                id="auth-password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
              />
            </div>

            {error && (
              <p role="alert" style={{ color: "var(--error)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                {error}
              </p>
            )}
            {notice && (
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                {notice}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="btn btn-primary btn-lg"
              style={{ width: "100%", marginTop: "0.5rem" }}
            >
              {busy ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
            </button>
          </form>

          <p style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.88rem", color: "var(--text-secondary)" }}>
            {mode === "login" ? (
              <>
                Don&apos;t have an account?{" "}
                <button
                  onClick={() => { setMode("signup"); setError(""); setNotice(""); }}
                  style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", padding: 0, font: "inherit" }}
                >
                  Sign up
                </button>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <button
                  onClick={() => { setMode("login"); setError(""); setNotice(""); }}
                  style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", padding: 0, font: "inherit" }}
                >
                  Log in
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </main>
  );
}
