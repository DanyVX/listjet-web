"use client";

import { useEffect, useRef, useState } from "react";
import {
  type AppNotification,
  getNotifications,
  clearNotifications,
  markAllRead,
  subscribeNotifications,
} from "@/lib/notifications";
import { IconX } from "./Icons";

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

  // Simple focus containment while open.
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
      <div className="lj-layer-scrim" onClick={onClose} />
      <div className="lj-notif" ref={panelRef} role="dialog" aria-modal="false" aria-label="Notifications">
        <div className="lj-notif-head">
          <span>Notifications</span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
            {items.length > 0 && (
              <button type="button" className="lj-notif-clear" onClick={() => clearNotifications()}>
                Clear all
              </button>
            )}
            <button type="button" className="lj-icon-btn" onClick={onClose} aria-label="Close notifications" ref={closeBtnRef}>
              <IconX />
            </button>
          </span>
        </div>
        {items.length === 0 ? (
          <div className="lj-notif-empty">
            You&apos;re all caught up. Finished runs and validation alerts land here.
          </div>
        ) : (
          <ul className="lj-notif-list" aria-live="polite">
            {items.map((n) => (
              <li key={n.id} className={`lj-notif-item k-${n.kind}`}>
                <span className="lj-notif-dot" />
                <div className="lj-notif-body">
                  <p className="lj-notif-title">{n.title}</p>
                  {n.detail && <p className="lj-notif-detail">{n.detail}</p>}
                  <p className="lj-notif-time">{timeAgo(n.at)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
