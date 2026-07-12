"use client";

import AppShell from "@/components/AppShell";
import { IconMap } from "@/components/Icons";

export default function RoadmapPage() {
  return (
    <AppShell title="Roadmap">
      <div className="lj-empty" style={{ marginTop: "var(--lj-s7)" }}>
        <div className="lj-empty-ico"><IconMap /></div>
        <h3>Roadmap is coming soon</h3>
        <p>
          We&apos;re putting together a public roadmap so you can see what&apos;s
          shipping next and vote on it.
        </p>
      </div>
    </AppShell>
  );
}
