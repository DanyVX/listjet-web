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
          description="We're putting together a public roadmap so you can see what's shipping next and vote on it. Got something you want prioritized in the meantime?"
          actionLabel="Message @listjet on X"
          actionHref="https://x.com/listjet"
        />
      </div>
    </AppShell>
  );
}
