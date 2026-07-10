"use client";

import { useEffect, useRef, useState } from "react";
import { IconGrid, IconList, IconDownload, IconCard } from "./Icons";

const TABS = [
  { id: "dashboard", label: "Dashboard" },
  { id: "tool", label: "Bulk listings" },
  { id: "exports", label: "Export CSV" },
  { id: "billing", label: "Billing & Usage" },
] as const;

type TabId = typeof TABS[number]["id"];
const DWELL_MS = 4200;

function MiniSidebar({ active }: { active: string }) {
  const items = [
    { k: "dashboard", label: "Dashboard", icon: <IconGrid /> },
    { k: "listings", label: "Listings", icon: <IconList /> },
    { k: "exports", label: "Exports", icon: <IconDownload /> },
    { k: "billing", label: "Billing & Usage", icon: <IconCard /> },
  ];
  return (
    <div className="mini-side">
      <div className="mb"><img src="/logo-mark.png" alt="" width={15} height={15} style={{ objectFit: "contain" }} /> ListJet</div>
      {items.map((i) => (
        <div key={i.k} className={`mi ${active === i.k ? "on" : ""}`}>{i.label}</div>
      ))}
    </div>
  );
}

/** Animated demo: Generating… → progress fills → Completed ✓. Replays each time this tab becomes active. */
function GenerateDemo({ active }: { active: boolean }) {
  const [phase, setPhase] = useState<"idle" | "generating" | "done">("idle");

  useEffect(() => {
    if (!active) { setPhase("idle"); return; }
    setPhase("generating");
    const t = setTimeout(() => setPhase("done"), 1800);
    return () => clearTimeout(t);
  }, [active]);

  return (
    <div className="mini-main">
      <div className="mini-h">Generate listings</div>
      <div className="mini-sub">Search a supplier, price, and build a CSV.</div>
      <div className="mini-row"><span>Supplier</span><span>carpartswholesale</span></div>
      <div className="mini-row"><span>Keyword</span><span>fender</span></div>
      <div className="mini-row"><span>Pricing formula</span><span>1.10× + $0.80</span></div>

      <div style={{ marginTop: "0.8rem" }}>
        {phase !== "done" ? (
          <>
            <div className="mini-row" style={{ border: "none", padding: "0 0 0.35rem" }}>
              <span style={{ color: "var(--accent)", fontWeight: 600 }}>Generating…</span>
            </div>
            <div className="mini-bar"><span className="demo-fill" /></div>
          </>
        ) : (
          <div className="mini-grid">
            <div className="mini-card"><div className="n">25</div><div className="l">Listings found</div></div>
            <div className="mini-card demo-pop"><div className="n">$3,363</div><div className="l">Total value</div></div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ProductPreview() {
  const [tab, setTab] = useState<TabId>("dashboard");
  const [paused, setPaused] = useState(false);
  const [tick, setTick] = useState(0); // bumps the progress-rail animation key on manual clicks

  useEffect(() => {
    if (paused) return;
    const idx = TABS.findIndex((t) => t.id === tab);
    const timer = setTimeout(() => {
      setTab(TABS[(idx + 1) % TABS.length].id);
    }, DWELL_MS);
    return () => clearTimeout(timer);
  }, [tab, paused]);

  function selectTab(id: TabId) {
    setTab(id);
    setTick((t) => t + 1);
  }

  return (
    <div onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <div className="preview-tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={`preview-tab ${tab === t.id ? "active" : ""}`}
            onClick={() => selectTab(t.id)}
          >
            {t.label}
            {tab === t.id && (
              <span className="preview-rail" key={`${t.id}-${tick}`}>
                <span className="preview-rail-fill" style={{ animationPlayState: paused ? "paused" : "running" }} />
              </span>
            )}
          </button>
        ))}
      </div>

      <div className="preview-stage">
        <div className={`preview-screen ${tab === "dashboard" ? "active" : ""}`}>
          <div className="mini-shell">
            <MiniSidebar active="dashboard" />
            <div className="mini-main">
              <div className="mini-h">Good afternoon 👋</div>
              <div className="mini-sub">Your activity at a glance.</div>
              <div className="mini-grid">
                <div className="mini-card"><div className="n">Starter</div><div className="l">Current plan</div></div>
                <div className="mini-card"><div className="n">312</div><div className="l">Listings this month</div></div>
                <div className="mini-card"><div className="n">9,688</div><div className="l">Remaining</div></div>
              </div>
              <div className="mini-row"><span>Monthly usage</span><span>3.1%</span></div>
              <div className="mini-bar"><span style={{ width: "3%" }} /></div>
            </div>
          </div>
        </div>

        <div className={`preview-screen ${tab === "tool" ? "active" : ""}`}>
          <div className="mini-shell">
            <MiniSidebar active="listings" />
            <GenerateDemo active={tab === "tool"} />
          </div>
        </div>

        <div className={`preview-screen ${tab === "exports" ? "active" : ""}`}>
          <div className="mini-shell">
            <MiniSidebar active="exports" />
            <div className="mini-main">
              <div className="mini-h">Exports</div>
              <div className="mini-sub">Download and organize CSV exports.</div>
              <div className="mini-row"><span>listjet_export_25.csv</span><span style={{ color: "var(--success)" }}>Ready</span></div>
              <div className="mini-row"><span>Format</span><span>eBay bulk upload</span></div>
              <div className="mini-row"><span>Rows</span><span>25</span></div>
              <div className="mini-row"><span>Generated</span><span>Just now</span></div>
            </div>
          </div>
        </div>

        <div className={`preview-screen ${tab === "billing" ? "active" : ""}`}>
          <div className="mini-shell">
            <MiniSidebar active="billing" />
            <div className="mini-main">
              <div className="mini-h">Billing &amp; Usage</div>
              <div className="mini-sub">Manage your plan, usage, and payment history.</div>
              <div className="mini-row"><span>Plan</span><span>Starter — $19/mo</span></div>
              <div className="mini-row"><span>Monthly usage</span><span>312 / 10,000</span></div>
              <div className="mini-bar"><span style={{ width: "3%" }} /></div>
              <div className="mini-row"><span>Renews</span><span>August 1</span></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
