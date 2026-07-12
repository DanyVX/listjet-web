"use client";

import { useEffect, useRef, useState } from "react";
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
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const filtered = DESTINATIONS.filter((d) =>
    d.label.toLowerCase().includes(q.toLowerCase())
  );

  useEffect(() => {
    if (!open) { setQ(""); setSel(0); }
  }, [open]);

  // Remember what had focus before opening, and hand it back on close —
  // required for a real modal, not just for show.
  useEffect(() => {
    if (open) {
      restoreFocusRef.current = document.activeElement as HTMLElement | null;
    } else if (restoreFocusRef.current) {
      restoreFocusRef.current.focus();
      restoreFocusRef.current = null;
    }
  }, [open]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (!open) return;
      if (e.key === "Escape") { onClose(); return; }
      if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, filtered.length - 1)); }
      if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
      if (e.key === "Enter") {
        e.preventDefault();
        const dest = filtered[sel];
        if (dest) { router.push(dest.href); onClose(); }
      }
      // Focus trap: Tab/Shift+Tab stay inside the panel.
      if (e.key === "Tab" && panelRef.current) {
        const focusables = panelRef.current.querySelectorAll<HTMLElement>(
          'input, [href], button, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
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
      <div
        className="cmdk-panel"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="cmdk-input-row">
          <IconSearch />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            placeholder="Jump to…"
            aria-label="Jump to a page"
          />
          <span className="kbd">Esc</span>
        </div>
        <div className="cmdk-list" role="listbox" aria-label="Destinations">
          {filtered.length === 0 ? (
            <div className="cmdk-empty">No matches for &quot;{q}&quot;</div>
          ) : (
            filtered.map((d, i) => (
              <div
                key={d.href}
                role="option"
                aria-selected={i === sel}
                className={`cmdk-item ${i === sel ? "selected" : ""}`}
                onMouseEnter={() => setSel(i)}
                onClick={() => { router.push(d.href); onClose(); }}
              >
                <span className="nav-ico">{d.icon}</span>
                {d.label}
              </div>
            ))
          )}
          <div className="cmdk-item" role="option" aria-selected={false} onClick={logout}>
            <span className="nav-ico"><IconLogout /></span>
            Log out
          </div>
        </div>
        <div className="cmdk-foot">
          <span><span className="kbd">↑</span><span className="kbd">↓</span> Navigate</span>
          <span><span className="kbd">↵</span> Select</span>
          <span><span className="kbd">Esc</span> Close</span>
        </div>
      </div>
    </>
  );
}
