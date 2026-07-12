"use client";

import AppShell from "@/components/AppShell";
import { IconChat } from "@/components/Icons";

export default function FeedbackPage() {
  return (
    <AppShell title="Feedback">
      <div className="lj-empty" style={{ marginTop: "var(--lj-s7)" }}>
        <div className="lj-empty-ico"><IconChat /></div>
        <h3>Feedback is coming soon</h3>
        <p>
          A built-in way to send feature requests and report issues is on the way.
          For now, reach out through the documentation.
        </p>
        <a href="/docs" className="lj-btn lj-btn-outline">Open documentation</a>
      </div>
    </AppShell>
  );
}
