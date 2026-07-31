"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconShield, IconCheck, IconBolt } from "@/components/Icons";
import { track } from "@/lib/analytics";

// Focused, chromeless auth screen — split into a trust panel (why this is
// safe) and a minimal form. No marketing nav/footer around it (see
// app/(marketing)/layout.tsx), so this owns the whole viewport.
export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const searchParams = useSearchParams();

  /**
   * Where to land after signing in. middleware.ts sets ?next=<path> when it
   * bounces someone off a protected page, so they resume exactly where they
   * were headed rather than always landing on /dashboard.
   *
   * Only same-origin ABSOLUTE PATHS are honoured. Without that check this is
   * an open redirect: ?next=https://evil.example would send a freshly
   * authenticated user straight off-site. Rejecting anything not starting
   * with a single "/" blocks both absolute URLs and protocol-relative
   * "//evil.example" forms.
   */
  function destination(): string {
    const next = searchParams.get("next");
    if (next && next.startsWith("/") && !next.startsWith("//")) return next;
    return "/dashboard";
  }
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function sendWelcome(token: string) {
    try {
      await fetch("/api/welcome", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch {
      // Nothing to do and nothing worth telling the customer.
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);

    if (mode === "signup") track("signup_started");

    try {
      if (mode === "signup") {
        const { data: signupData, error: signupError } = await supabaseBrowser.auth.signUp({
          email,
          password,
          options: { data: { display_name: name.trim() } },
        });
        if (signupError) throw signupError;

        // Fire-and-forget: the account exists either way, and a mail
        // failure must not turn a successful signup into an error the
        // customer sees. Needs a session to authenticate, so with email
        // confirmation on this fires at first login instead (below).
        if (signupData.session) void sendWelcome(signupData.session.access_token);

        if (!signupData.session) {
          // Email confirmation is required — there's no session yet, so
          // redirecting to /dashboard would just bounce back to /login.
          track("signup_completed", { confirmation: "email_required" });
          setNotice("Account created. Check your email to confirm it, then log in.");
          setPassword("");
          return;
        }
        track("signup_completed", { confirmation: "none" });
        setNotice("Account created — redirecting…");
      } else {
        const { error: loginError } =
          await supabaseBrowser.auth.signInWithPassword({ email, password });
        if (loginError) throw loginError;
        // Covers the email-confirmation flow: signup had no session, so
        // the welcome couldn't be sent then. /api/welcome is idempotent,
        // so calling it on every login is safe — only the first one that
        // claims the row actually sends.
        const { data: sess } = await supabaseBrowser.auth.getSession();
        if (sess.session) void sendWelcome(sess.session.access_token);
      }
      router.push(destination());
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      <aside className="auth-aside">
        <Link href="/" className="auth-aside-brand">
          <span className="jet-mark" style={{ width: 24, height: 24, display: "grid", placeItems: "center" }}>
            <img src="/logo-mark.png" alt="" width={24} height={24} style={{ width: "100%", height: "100%", objectFit: "contain" }} />
          </span>
          ListJet
        </Link>

        <div className="auth-aside-copy">
          <h2>Bulk eBay listing generation, without handing over your account.</h2>
          <p>You stay in control of every upload — ListJet only ever reads public listings.</p>

          <ul className="auth-trust-list">
            <li><IconShield /> Official eBay Browse API — no scraping, no gray areas</li>
            <li><IconCheck /> Nothing lists or edits your eBay account automatically</li>
            <li><IconBolt /> Built by a seller running 8,000+ live listings</li>
          </ul>
        </div>

        <div />
      </aside>

      <div className="auth-panel">
        <div className="auth-panel-inner">
          <Link href="/" className="auth-panel-back">← Back to listjet.com</Link>

          <h1 className="text-h1">
            {mode === "login" ? "Log in" : "Create your account"}
          </h1>
          <p className="text-body">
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
                minLength={mode === "signup" ? 8 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "At least 8 characters" : "Your password"}
              />
            </div>

            {mode === "login" && (
              <p style={{ textAlign: "right", marginTop: "-0.4rem", marginBottom: "0.75rem" }}>
                <Link
                  href="/forgot-password"
                  style={{ fontSize: "0.82rem", color: "var(--accent)" }}
                >
                  Forgot password?
                </Link>
              </p>
            )}

            {error && (
              <p role="alert" style={{ color: "var(--error)", fontSize: "0.85rem", marginBottom: "1rem" }}>
                {error}
              </p>
            )}
            {notice && (
              <p role="status" style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "1rem" }}>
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
                <Link href="/signup" style={{ color: "var(--accent)" }}>Sign up</Link>
              </>
            ) : (
              <>
                Already have an account?{" "}
                <Link href="/login" style={{ color: "var(--accent)" }}>Log in</Link>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
