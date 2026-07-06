"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";
import AppShell from "@/components/AppShell";

const TABS = ["Profile", "Appearance", "Notifications", "API", "Danger Zone"] as const;
type Tab = typeof TABS[number];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>("Profile");
  const [email, setEmail] = useState("");

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => {
      setEmail(data.session?.user.email ?? "");
    });
  }, []);

  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Settings</h1>
        <p className="page-sub">Manage your account and preferences.</p>
      </div>

      <div className="tabs">
        {TABS.map((t) => (
          <button key={t} className={`tab ${tab === t ? "active" : ""}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === "Profile" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Profile</div>
          <div className="field">
            <label>Email</label>
            <input value={email} disabled />
          </div>
          <div className="field">
            <label>Display name</label>
            <input placeholder={email ? email.split("@")[0] : "Your name"} />
          </div>
          <button className="btn btn-primary" style={{ marginTop: "0.5rem" }}>Save changes</button>
        </div>
      )}

      {tab === "Appearance" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Appearance</div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.5 }}>
            Use the theme toggle in the top bar to switch between light and dark mode. Your choice is remembered on this device.
          </p>
        </div>
      )}

      {tab === "Notifications" && (
        <div className="widget" style={{ maxWidth: 520 }}>
          <div className="widget-title">Notifications</div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.5 }}>
            Email notifications for completed runs and monthly usage summaries are coming soon.
          </p>
        </div>
      )}

      {tab === "API" && (
        <div className="empty" style={{ maxWidth: 520 }}>
          <h3>API access — coming soon</h3>
          <p>Programmatic access to generate listings from your own scripts is on the roadmap.</p>
        </div>
      )}

      {tab === "Danger Zone" && (
        <div className="widget" style={{ maxWidth: 520, borderColor: "var(--error)" }}>
          <div className="widget-title" style={{ color: "var(--error)" }}>Danger zone</div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", lineHeight: 1.5, marginBottom: "1rem" }}>
            Deleting your account is permanent and removes all your data. This can&apos;t be undone.
          </p>
          <button className="btn btn-secondary" style={{ borderColor: "var(--error)", color: "var(--error)" }}>Delete account</button>
        </div>
      )}
    </AppShell>
  );
}
