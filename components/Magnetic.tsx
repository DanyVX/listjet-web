"use client";

import { useRef } from "react";

export default function Magnetic({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);

  function onMove(e: React.MouseEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const child = el.firstElementChild as HTMLElement | null;
    if (child) child.style.transform = `translate(${x * 0.18}px, ${y * 0.35}px)`;
  }
  function onLeave() {
    const child = ref.current?.firstElementChild as HTMLElement | null;
    if (child) child.style.transform = "translate(0, 0)";
  }

  return (
    <div ref={ref} onMouseMove={onMove} onMouseLeave={onLeave} className={`magnetic-wrap ${className}`} style={{ display: "inline-block" }}>
      {children}
    </div>
  );
}
