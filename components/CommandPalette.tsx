"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconGrid, IconList, IconDownload, IconCard, IconGear, IconBook,
  IconTag, IconLogout, IconSearch,
} from "./Icons";
import { supabaseBrowser } from "@/lib/supabase-browser";

const DESTINATIONS = [
  { label: "Dashboard", href: "/dashboard", icon: <IconGrid /> },
  { label: "Generate listings", href: "/tool", icon: <IconTag /> },
  { label: "Listings", href: "/listings", icon: <IconList /> },
  { label: "Exports", href: "/exports", icon: <IconDownload /> },
  { label: "Billing & Usage", href: "/billing", icon: <IconCard /> },
  { label: "Settings", href: "/settings", icon: <IconGear /> },
  { label: "Documentation", href: "/docs", icon: <IconBook /> },
];

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);

  const filtered = DESTINATIONS.filter((d) =>
    d.label.toLowerCase().includes(q.toLowerCase())
  );

  useEffect(() => {
    if (!open) { setQ(""); setSel(0); }
  }, [open]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
      if (e.key === "Enter") {
        e.preventDefault();
        const dest = filtered[sel];
        if (dest) { router.push(dest.href); onClose(); }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, filtered, sel, router, onClose]);

  async function logout() {
    await supabaseBrowser.auth.signOut();
    router.push("/");
    onClose();
  }

  if (!open) return null;

  return (
    <>
      <div className="cmdk-scrim" onClick={onClose} />
      <div className="cmdk-panel">
        <div className="cmdk-input-row">
          <IconSearch />
          <input
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            placeholder="Jump to…"
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="cmdk-list">
          {filtered.length === 0 ? (
            <div className="cmdk-empty">No matches for &quot;{q}&quot;</div>
          ) : (
            filtered.map((d, i) => (
              <div
                key={d.href}
                className={`cmdk-item ${i === sel ? "selected" : ""}`}
                onMouseEnter={() => setSel(i)}
                onClick={() => { router.push(d.href); onClose(); }}
              >
                <span className="nav-ico">{d.icon}</span>
                {d.label}
              </div>
            ))
          )}
          <div className="cmdk-item" onClick={logout}>
            <span className="nav-ico"><IconLogout /></span>
            Log out
          </div>
        </div>
      </div>
    </>
  );
}
