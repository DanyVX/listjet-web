"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { showToast } from "@/components/ToastHost";
import { IconCheck, IconSun, IconMoon } from "@/components/Icons";
import { clearNotifications, getToastsEnabled, setToastsEnabled } from "@/lib/notifications";

const TABS = ["Profile", "Appearance", "Notifications", "Danger Zone"] as const;
type Tab = typeof TABS[number];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("Profile");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [theme, setTheme] = useState<string>("light");
  const [toastsOn, setToastsOn] = useState(true);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    supabaseBrowser.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "");
      setDisplayName((data.user?.user_metadata?.display_name as string) ?? "");
    });
    setTheme(document.documentElement.getAttribute("data-theme") || "light");
    setToastsOn(getToastsEnabled());
  }, []);

  async function saveProfile() {
    setSaving(true);
    const { error } = await supabaseBrowser.auth.updateUser({
      data: { display_name: displayName.trim() },
    });
    setSaving(false);
    if (error) {
      showToast("Couldn't save changes — try again.", "error");
      return;
    }
    showToast("Changes saved");
    setJustSaved(true);
    if (savedTimer.current) clearTimeout(savedTimer.current);
    savedTimer.current = setTimeout(() => setJustSaved(false), 1800);
  }

  function applyTheme(next: "light" | "dark") {
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("theme", next);
  }

  function toggleToasts(next: boolean) {
    setToastsOn(next);
    setToastsEnabled(next);
  }

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">Manage your account and preferences.</p>
      </div>

      <div className="tabs" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={`tab ${tab === t ? "active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Profile" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Profile</div>
          <div className="field">
            <label htmlFor="settings-email">Email</label>
            <input id="settings-email" value={email} disabled />
          </div>
          <div className="field">
            <label htmlFor="settings-name">Display name</label>
            <input
              id="settings-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder={email ? email.split("@")[0] : "Your name"}
              maxLength={60}
            />
          </div>
          <button
            className={`btn btn-primary ${justSaved ? "btn-just-saved" : ""}`}
            style={{ marginTop: "0.5rem" }}
            onClick={saveProfile}
            disabled={saving}
          >
            {justSaved ? (<><IconCheck /> Saved</>) : saving ? "Saving…" : "Save changes"}
          </button>
        </div>
      )}

      {tab === "Appearance" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Appearance</div>
          <p className="text-body" style={{ marginBottom: "0.9rem" }}>
            Choose how ListJet looks on this device. Your choice is saved locally and applied immediately.
          </p>
          <div className="theme-picker" role="radiogroup" aria-label="Theme">
            <button
              type="button"
              role="radio"
              aria-checked={theme === "light"}
              className={`theme-option ${theme === "light" ? "active" : ""}`}
              onClick={() => applyTheme("light")}
            >
              <IconSun /> Light
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === "dark"}
              className={`theme-option ${theme === "dark" ? "active" : ""}`}
              onClick={() => applyTheme("dark")}
            >
              <IconMoon /> Dark
            </button>
          </div>
        </div>
      )}

      {tab === "Notifications" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Notifications</div>
          <div className="settings-toggle-row">
            <div>
              <div className="settings-toggle-label">Toast pop-ups</div>
              <p className="text-body">Show a brief pop-up in the corner for exports, saves, and errors.</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={toastsOn}
              className={`switch ${toastsOn ? "on" : ""}`}
              onClick={() => toggleToasts(!toastsOn)}
            >
              <span className="switch-knob" />
            </button>
          </div>
          <div className="settings-toggle-row" style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: "0.9rem", marginTop: "0.9rem" }}>
            <div>
              <div className="settings-toggle-label">Notification history</div>
              <p className="text-body">
                Export results and validation alerts are always logged to the bell icon in the top bar.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => { clearNotifications(); showToast("Notification history cleared"); }}
            >
              Clear history
            </button>
          </div>
          <p className="text-caption" style={{ marginTop: "1rem", textTransform: "none", letterSpacing: 0, fontWeight: 400 }}>
            Email digests for completed runs and monthly usage summaries are on the roadmap — not available yet.
          </p>
        </div>
      )}

      {tab === "Danger Zone" && (
        <div className="widget" style={{ maxWidth: 520, borderColor: "var(--error)" }}>
          <div className="widget-title" style={{ color: "var(--error)" }}>Danger zone</div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.5, marginBottom: "1rem" }}>
            Deleting your account is permanent and removes all your data. This can&apos;t be undone.
          </p>
          {!confirmDelete ? (
            <button
              className="btn btn-secondary"
              style={{ borderColor: "var(--error)", color: "var(--error)" }}
              onClick={() => setConfirmDelete(true)}
            >
              Delete account
            </button>
          ) : (
            <div>
              <p style={{ fontSize: "0.9rem", lineHeight: 1.55, marginBottom: "0.75rem" }}>
                While ListJet is in early access, deletions are handled manually. Message{" "}
                <a href="https://x.com/listjet" target="_blank" rel="noopener noreferrer" style={{ color: "var(--accent)" }}>@listjet on X</a>{" "}
                from this account&apos;s email and your account and data will be removed within 48 hours.
              </p>
              <button className="btn btn-secondary" onClick={() => setConfirmDelete(false)}>
                Never mind
              </button>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}
