"use client";

import { useEffect, useState } from "react";

export default function UsageBar({ pct }: { pct: number }) {
  const [width, setWidth] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { setWidth(pct); return; }
    const t = setTimeout(() => setWidth(pct), 80);
    return () => clearTimeout(t);
  }, [pct]);

  const cls = pct >= 95 ? "crit" : pct >= 80 ? "warn" : "";

  return (
    <>
      <div className="lj-meter">
        <span className={cls} style={{ width: `${width}%` }} />
      </div>
      {pct >= 100 && (
        <p className="lj-caption" style={{ color: "var(--lj-err)", fontWeight: 500, marginTop: "var(--lj-s2)" }}>
          You&apos;ve reached your monthly limit. Upgrade to keep generating.
        </p>
      )}
    </>
  );
}
