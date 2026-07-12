"use client";

import { useEffect, useState } from "react";
import { getToastsEnabled } from "@/lib/notifications";

export type ToastType = "success" | "error" | "info";

export function showToast(message: string, type: ToastType = "success") {
  window.dispatchEvent(new CustomEvent("lj-toast", { detail: { message, type } }));
}

type ToastItem = { id: number; message: string; type: ToastType; leaving?: boolean };

function ToastIcon({ type }: { type: ToastType }) {
  if (type === "error") {
    return (
      <svg className="check-draw error" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" />
        <path d="M9 9l6 6M15 9l-6 6" />
      </svg>
    );
  }
  if (type === "info") {
    return (
      <svg className="check-draw info" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" />
        <path d="M12 11v5.5" />
        <circle cx="12" cy="7.75" r="0.5" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  return (
    <svg className="check-draw" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="10" />
      <path d="M7.5 12.5l3 3 6-6.5" />
    </svg>
  );
}

export default function ToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 0;
    function onToast(e: Event) {
      if (!getToastsEnabled()) return;
      const { message, type } = (e as CustomEvent).detail as { message: string; type: ToastType };
      const id = ++counter;
      setToasts((t) => [...t, { id, message, type }]);
      const duration = type === "error" ? 4200 : 3000;
      setTimeout(() => {
        setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
      }, duration);
      setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
      }, duration + 220);
    }
    window.addEventListener("lj-toast", onToast);
    return () => window.removeEventListener("lj-toast", onToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.type} ${t.leaving ? "leaving" : ""}`}>
          <ToastIcon type={t.type} />
          {t.message}
        </div>
      ))}
    </div>
  );
}
