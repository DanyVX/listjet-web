"use client";

import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { IconChat } from "@/components/Icons";

export default function FeedbackPage() {
  return (
    <AppShell title="Feedback">
      <div style={{ marginTop: "var(--lj-s7)" }}>
        <EmptyState
          icon={<IconChat />}
          title="A built-in feedback form is coming soon"
          description="For now, feature requests and bug reports go straight to us on X — we read every message."
          actionLabel="Message @listjet on X"
          actionHref="https://x.com/listjet"
        />
      </div>
    </AppShell>
  );
}
