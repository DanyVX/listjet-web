"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    setItems(getNotifications());
    const unsub = subscribeNotifications(() => setItems(getNotifications()));
    markAllRead();
    return unsub;
  }, []);

  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={onClose} />
      <div className="notif-panel">
        <div className="notif-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          Notifications
          {items.length > 0 && (
            <button
              type="button"
              className="icon-btn"
              style={{ fontSize: "0.72rem", color: "var(--text-secondary)" }}
              onClick={() => clearNotifications()}
            >
              Clear all
            </button>
          )}
        </div>
        {items.length === 0 ? (
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", padding: "0.75rem 0.7rem 0.5rem", lineHeight: 1.5 }}>
            You&apos;re all caught up. We&apos;ll notify you here when a listing run finishes, or if
            validation finds something worth a look.
          </p>
        ) : (
          <ul className="notif-list">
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
