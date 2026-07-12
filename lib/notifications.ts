"use client";

// Lightweight client-side notification history. Every export, validation
// result, warning, or recovery the user should be able to look back on gets
// logged here — persisted to localStorage so it survives refreshes, and
// broadcast via a window event so NotificationsPanel (and anything else)
// updates live without prop drilling.

export type NotificationKind = "export" | "validation" | "warning" | "error" | "update" | "recovery";

export type AppNotification = {
  id: string;
  kind: NotificationKind;
  title: string;
  detail?: string;
  at: number; // epoch ms
  read: boolean;
};

const STORAGE_KEY = "lj_notifications_v1";
const MAX_STORED = 50;
const EVENT_NAME = "lj-notifications-changed";

function readAll(): AppNotification[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: AppNotification[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_STORED)));
  } catch {
    // storage full/unavailable — notifications just won't persist this session
  }
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}

export function pushNotification(kind: NotificationKind, title: string, detail?: string): void {
  const item: AppNotification = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    kind,
    title,
    detail,
    at: Date.now(),
    read: false,
  };
  writeAll([item, ...readAll()]);
}

export function getNotifications(): AppNotification[] {
  return readAll();
}

export function markAllRead(): void {
  writeAll(readAll().map((n) => ({ ...n, read: true })));
}

export function clearNotifications(): void {
  writeAll([]);
}

export function unreadCount(): number {
  return readAll().filter((n) => !n.read).length;
}

export function subscribeNotifications(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENT_NAME, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT_NAME, cb);
    window.removeEventListener("storage", cb);
  };
}

// Real, client-only preference (no backend involved): whether transient
// toast pop-ups are shown. The bell panel's notification history is
// unaffected — this only controls the corner pop-up UI. Surfaced in
// Settings → Notifications.
const TOAST_PREF_KEY = "lj_toasts_enabled";

export function getToastsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = window.localStorage.getItem(TOAST_PREF_KEY);
    return raw === null ? true : raw === "1";
  } catch {
    return true;
  }
}

export function setToastsEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(TOAST_PREF_KEY, enabled ? "1" : "0");
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT_NAME));
}
