"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AppNotification,
  getNotifications,
  markAllRead,
  clearNotifications,
  subscribeNotifications,
} from "@/lib/notifications";

const KIND_ICON: Record<AppNotification["kind"], string> = {
  export: "✓",
  validation: "◎",
  warning: "!",
  error: "✕",
  update: "↻",
  recovery: "⟲",
};

function timeAgo(at: number): string {
  const s = Math.floor((Date.now() - at) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
}

export default function NotificationsPanel({ onClose }: { onClose: () => void }) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setItems(getNotifications());
    const unsub = subscribeNotifications(() => setItems(getNotifications()));
    markAllRead();
    closeBtnRef.current?.focus();
    return unsub;
  }, []);

  // Simple focus containment: Tab/Shift+Tab cycle within the panel while open.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Tab" || !panelRef.current) return;
      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'button, [href], [tabindex]:not([tabindex="-1"])'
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
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={onClose} />
      <div className="notif-panel" ref={panelRef} role="dialog" aria-modal="false" aria-label="Notifications">
        <div className="notif-head">
          <span>Notifications</span>
          <div className="notif-head-actions">
            {items.length > 0 && (
              <button type="button" className="notif-clear" onClick={() => clearNotifications()}>
                Clear all
              </button>
            )}
            <button type="button" className="notif-close" onClick={onClose} aria-label="Close notifications" ref={closeBtnRef}>
              ×
            </button>
          </div>
        </div>
        {items.length === 0 ? (
          <div className="mini-empty" style={{ padding: "1.5rem 0.75rem" }}>
            <p>
              You&apos;re all caught up. We&apos;ll notify you here when a listing run finishes,
              or if validation finds something worth a look.
            </p>
          </div>
        ) : (
          <ul className="notif-list" aria-live="polite">
            {items.map((n) => (
              <li key={n.id} className={`notif-item notif-${n.kind}`}>
                <span className="notif-icon">{KIND_ICON[n.kind]}</span>
                <div className="notif-body">
                  <p className="notif-title">{n.title}</p>
                  {n.detail && <p className="notif-detail">{n.detail}</p>}
                  <p className="notif-time">{timeAgo(n.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
