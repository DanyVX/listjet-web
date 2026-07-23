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
          description="For now, send feature requests and bug reports to us on WhatsApp and we'll reply directly — you can also reach us at @listjet on X."
          actionLabel="WhatsApp us"
          actionHref="https://wa.me/14195737201"
        />
      </div>
    </AppShell>
  );
}
