"use client";

import AppShell from "@/components/AppShell";
import { IconMap } from "@/components/Icons";

export default function RoadmapPage() {
  return (
    <AppShell>
      <div className="page-head">
        <h1 className="page-title">Roadmap</h1>
        <p className="page-sub">What we&apos;re building next.</p>
      </div>
      <div className="empty">
        <div className="empty-ico"><IconMap /></div>
        <h3>Roadmap is coming soon</h3>
        <p>We&apos;re putting together a public roadmap so you can see what&apos;s shipping next and vote on it.</p>
      </div>
    </AppShell>
  );
}
