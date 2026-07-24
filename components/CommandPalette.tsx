"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  IconGrid, IconList, IconDownload, IconCard, IconGear, IconBook,
  IconTag, IconLogout, IconSearch, IconSun, IconMoon, IconStore, IconLayers,
  IconTools,
} from "./Icons";
import { supabaseBrowser } from "@/lib/supabase-browser";

type Command = {
  label: string;
  hint?: string;
  icon: React.ReactNode;
  group: "Actions" | "Go to";
  run: (router: ReturnType<typeof useRouter>) => void | Promise<void>;
};

const COMMANDS: Command[] = [
  { label: "New batch", hint: "Generate listings", icon: <IconTag />, group: "Actions", run: (r) => r.push("/tool") },
  {
    label: "Toggle theme",
    hint: "Light / dark",
    icon: <ThemeCommandIcon />,
    group: "Actions",
    run: () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("theme", next); } catch {}
    },
  },
  { label: "Overview", icon: <IconGrid />, group: "Go to", run: (r) => r.push("/dashboard") },
  { label: "Stores", icon: <IconStore />, group: "Go to", run: (r) => r.push("/stores") },
  { label: "Generate", icon: <IconTag />, group: "Go to", run: (r) => r.push("/tool") },
  { label: "Categories", icon: <IconTools />, group: "Go to", run: (r) => r.push("/categories") },
  { label: "Inventory", icon: <IconLayers />, group: "Go to", run: (r) => r.push("/inventory") },
  { label: "Listings", icon: <IconList />, group: "Go to", run: (r) => r.push("/listings") },
  { label: "Exports", icon: <IconDownload />, group: "Go to", run: (r) => r.push("/exports") },
  { label: "Billing & usage", icon: <IconCard />, group: "Go to", run: (r) => r.push("/billing") },
  { label: "Settings", icon: <IconGear />, group: "Go to", run: (r) => r.push("/settings") },
  { label: "Documentation", icon: <IconBook />, group: "Go to", run: (r) => r.push("/docs") },
  {
    label: "Sign out",
    icon: <IconLogout />,
    group: "Actions",
    run: async (r) => {
      try {
        Object.keys(window.localStorage)
          .filter((k) => k.startsWith("lj_tool_draft_"))
          .forEach((k) => window.localStorage.removeItem(k));
      } catch {
        // storage unavailable — nothing to clean up
      }
      await supabaseBrowser.auth.signOut();
      r.push("/");
    },
  },
];

function ThemeCommandIcon() {
  // Resolved at render time so the icon matches the theme being switched to.
  if (typeof document !== "undefined" && document.documentElement.getAttribute("data-theme") === "dark") {
    return <IconSun />;
  }
  return <IconMoon />;
}

export default function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const filtered = COMMANDS.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  const groups: { name: Command["group"]; items: { cmd: Command; index: number }[] }[] = [];
  filtered.forEach((cmd, index) => {
    const g = groups.find((x) => x.name === cmd.group);
    if (g) g.items.push({ cmd, index });
    else groups.push({ name: cmd.group, items: [{ cmd, index }] });
  });

  useEffect(() => {
    if (!open) { setQ(""); setSel(0); }
  }, [open]);

  // Remember what had focus before opening, and hand it back on close.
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
        const cmd = filtered[sel];
        if (cmd) { cmd.run(router); onClose(); }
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

  if (!open) return null;

  return (
    <>
      <div className="lj-cmdk-scrim" onClick={onClose} />
      <div
        className="lj-cmdk"
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
      >
        <div className="lj-cmdk-input">
          <IconSearch />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={(e) => { setQ(e.target.value); setSel(0); }}
            placeholder="Type a command or search…"
            aria-label="Type a command or search"
          />
          <span className="lj-kbd">Esc</span>
        </div>
        <div className="lj-cmdk-list" role="listbox" aria-label="Commands">
          {filtered.length === 0 ? (
            <div className="lj-cmdk-empty">No results for &quot;{q}&quot;</div>
          ) : (
            groups.map((group) => (
              <div key={group.name}>
                <div className="lj-cmdk-group">{group.name}</div>
                {group.items.map(({ cmd, index }) => (
                  <div
                    key={cmd.label}
                    role="option"
                    aria-selected={index === sel}
                    className={`lj-cmdk-item ${index === sel ? "selected" : ""}`}
                    onMouseEnter={() => setSel(index)}
                    onClick={() => { cmd.run(router); onClose(); }}
                  >
                    {cmd.icon}
                    {cmd.label}
                    {cmd.hint && <span className="lj-cmdk-hint">{cmd.hint}</span>}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
        <div className="lj-cmdk-foot">
          <span><span className="lj-kbd">↑</span><span className="lj-kbd">↓</span> Navigate</span>
          <span><span className="lj-kbd">↵</span> Select</span>
          <span><span className="lj-kbd">Esc</span> Close</span>
        </div>
      </div>
    </>
  );
}
