"use client";

import AppShell from "@/components/AppShell";
import EmptyState from "@/components/EmptyState";
import { IconMap } from "@/components/Icons";

export default function RoadmapPage() {
  return (
    <AppShell title="Roadmap">
      <div style={{ marginTop: "var(--lj-s7)" }}>
        <EmptyState
          icon={<IconMap />}
          title="Roadmap is coming soon"
          description="We're putting together a public roadmap so you can see what's shipping next and vote on it. Got something you want prioritized in the meantime? Message us on WhatsApp — or find us at @listjet on X."
          actionLabel="WhatsApp us"
          actionHref="https://wa.me/14195737201"
        />
      </div>
    </AppShell>
  );
}
