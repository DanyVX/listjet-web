"use client";

import { useEffect, useState } from "react";
import { getToastsEnabled } from "@/lib/notifications";

export type ToastType = "success" | "error" | "info";

export function showToast(message: string, type: ToastType = "success") {
  window.dispatchEvent(new CustomEvent("lj-toast", { detail: { message, type } }));
}

type ToastItem = { id: number; message: string; type: ToastType; leaving?: boolean };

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
      }, duration + 180);
    }
    window.addEventListener("lj-toast", onToast);
    return () => window.removeEventListener("lj-toast", onToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="lj-toast-stack" role="status" aria-live="polite" aria-atomic="false">
      {toasts.map((t) => (
        <div key={t.id} className={`lj-toast ${t.type} ${t.leaving ? "leaving" : ""}`}>
          <span className="lj-toast-dot" />
          {t.message}
        </div>
      ))}
    </div>
  );
}
