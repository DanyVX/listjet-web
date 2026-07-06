"use client";

import AppShell from "@/components/AppShell";
import { IconChat } from "@/components/Icons";

export default function FeedbackPage() {
  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Feedback</h1>
        <p className="page-sub">Tell us what would make ListJet better.</p>
      </div>
      <div className="empty">
        <div className="empty-ico"><IconChat /></div>
        <h3>Feedback is coming soon</h3>
        <p>A built-in way to send feature requests and report issues is on the way. For now, reach out through the docs.</p>
      </div>
    </AppShell>
  );
}
