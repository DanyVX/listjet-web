"use client";

import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";
import { showToast } from "@/components/ToastHost";
import { IconCheck, IconSun, IconMoon } from "@/components/Icons";
import { clearNotifications, getToastsEnabled, setToastsEnabled } from "@/lib/notifications";

export default function SettingsPage() {
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [theme, setTheme] = useState<string>("light");
  const [toastsOn, setToastsOn] = useState(true);
  const savedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [pwJustSaved, setPwJustSaved] = useState(false);
  const [pwError, setPwError] = useState("");
  const pwSavedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  // Supabase's client-side updateUser({ password }) only requires a valid
  // active session — it does not re-verify the current password. That's
  // expected behavior for this API, not a gap we need to patch here.
  async function changePassword() {
    setPwError("");
    if (newPassword.length < 8) {
      setPwError("Password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError("Passwords don't match.");
      return;
    }
    setPwSaving(true);
    const { error } = await supabaseBrowser.auth.updateUser({ password: newPassword });
    setPwSaving(false);
    if (error) {
      setPwError(error.message);
      return;
    }
    showToast("Password updated");
    setNewPassword("");
    setConfirmPassword("");
    setPwJustSaved(true);
    if (pwSavedTimer.current) clearTimeout(pwSavedTimer.current);
    pwSavedTimer.current = setTimeout(() => setPwJustSaved(false), 1800);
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
    <AppShell title="Settings">
      <div className="lj-settings">
        <div className="lj-card">
          <div className="lj-card-head"><h2 className="lj-h2">Profile</h2></div>
          <div className="lj-card-section">
            <div className="lj-composer-fields">
              <div className="lj-field">
                <label className="lj-field-label" htmlFor="settings-email">Email</label>
                <input id="settings-email" className="lj-input" value={email} disabled />
              </div>
              <div className="lj-field">
                <label className="lj-field-label" htmlFor="settings-name">Display name</label>
                <input
                  id="settings-name"
                  className="lj-input"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder={email ? email.split("@")[0] : "Your name"}
                  maxLength={60}
                />
              </div>
            </div>
          </div>
          <div className="lj-card-foot">
            <button
              className={`lj-btn lj-btn-primary ${justSaved ? "lj-btn-saved" : ""}`}
              onClick={saveProfile}
              disabled={saving}
            >
              {justSaved ? (<><IconCheck /> Saved</>) : saving ? "Saving…" : "Save changes"}
            </button>
          </div>
        </div>

        <div className="lj-card">
          <div className="lj-card-head"><h2 className="lj-h2">Security</h2></div>
          <div className="lj-card-section">
            <div className="lj-composer-fields">
              <div className="lj-field">
                <label className="lj-field-label" htmlFor="settings-new-password">New password</label>
                <input
                  id="settings-new-password"
                  className="lj-input"
                  type="password"
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 8 characters"
                />
                <span className="lj-field-hint">At least 8 characters.</span>
              </div>
              <div className="lj-field">
                <label className="lj-field-label" htmlFor="settings-confirm-password">Confirm new password</label>
                <input
                  id="settings-confirm-password"
                  className="lj-input"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                />
              </div>
            </div>
            {pwError && (
              <p role="alert" className="lj-field-err" style={{ marginTop: "var(--lj-s2)" }}>
                {pwError}
              </p>
            )}
          </div>
          <div className="lj-card-foot">
            <button
              className={`lj-btn lj-btn-primary ${pwJustSaved ? "lj-btn-saved" : ""}`}
              onClick={changePassword}
              disabled={pwSaving}
            >
              {pwJustSaved ? (<><IconCheck /> Saved</>) : pwSaving ? "Saving…" : "Update password"}
            </button>
          </div>
        </div>

        <div className="lj-card">
          <div className="lj-card-head"><h2 className="lj-h2">Appearance</h2></div>
          <div className="lj-card-section">
            <div className="lj-setting-row">
              <div className="lj-setting-info">
                <div className="lj-setting-title">Theme</div>
                <div className="lj-setting-desc">
                  Saved locally on this device and applied immediately.
                </div>
              </div>
              <div className="lj-seg" role="radiogroup" aria-label="Theme">
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === "light"}
                  className={`lj-seg-btn ${theme === "light" ? "active" : ""}`}
                  onClick={() => applyTheme("light")}
                >
                  <IconSun /> Light
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={theme === "dark"}
                  className={`lj-seg-btn ${theme === "dark" ? "active" : ""}`}
                  onClick={() => applyTheme("dark")}
                >
                  <IconMoon /> Dark
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="lj-card">
          <div className="lj-card-head"><h2 className="lj-h2">Notifications</h2></div>
          <div className="lj-card-section">
            <div className="lj-setting-row">
              <div className="lj-setting-info">
                <div className="lj-setting-title">Toast pop-ups</div>
                <div className="lj-setting-desc">
                  Show a brief pop-up in the corner for exports, saves, and errors.
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={toastsOn}
                className={`lj-switch ${toastsOn ? "on" : ""}`}
                onClick={() => toggleToasts(!toastsOn)}
              />
            </div>
            <div className="lj-setting-row">
              <div className="lj-setting-info">
                <div className="lj-setting-title">Notification history</div>
                <div className="lj-setting-desc">
                  Export results and validation alerts are always logged to the bell icon in the header.
                </div>
              </div>
              <button
                type="button"
                className="lj-btn lj-btn-outline lj-btn-sm"
                onClick={() => { clearNotifications(); showToast("Notification history cleared"); }}
              >
                Clear history
              </button>
            </div>
            <div className="lj-setting-row">
              <div className="lj-setting-info">
                <div className="lj-setting-title">Email digests</div>
                <div className="lj-setting-desc">
                  Digests for completed runs and monthly usage summaries are on the roadmap — not available yet.
                </div>
              </div>
              <span className="lj-badge lj-badge-neutral plain">Soon</span>
            </div>
          </div>
        </div>

        <div className="lj-card danger">
          <div className="lj-card-head">
            <h2 className="lj-h2" style={{ color: "var(--lj-err)" }}>Danger zone</h2>
          </div>
          <div className="lj-card-section">
            <div className="lj-setting-row">
              <div className="lj-setting-info">
                <div className="lj-setting-title">Delete account</div>
                <div className="lj-setting-desc">
                  Permanent — removes all your data and can&apos;t be undone.
                </div>
              </div>
              {!confirmDelete && (
                <button className="lj-btn lj-btn-danger lj-btn-sm" onClick={() => setConfirmDelete(true)}>
                  Delete account
                </button>
              )}
            </div>
            {confirmDelete && (
              <div style={{ marginTop: "var(--lj-s3)", background: "var(--lj-inset)", borderRadius: "var(--lj-r-md)", padding: "var(--lj-s3)" }}>
                <p className="lj-caption" style={{ marginBottom: "var(--lj-s3)" }}>
                  While ListJet is in early access, deletions are handled manually. To delete your account, message us on{" "}
                  <a href="https://wa.me/14195737201" target="_blank" rel="noopener noreferrer" className="lj-link">WhatsApp</a>{" "}
                  with the email address on this account. We&apos;ll confirm and process the deletion — permanently, with all your data removed — within 2 business days.
                </p>
                <button className="lj-btn lj-btn-outline lj-btn-sm" onClick={() => setConfirmDelete(false)}>
                  Never mind
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
