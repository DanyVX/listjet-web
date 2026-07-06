"use client";

import { useEffect, useState } from "react";

export function showToast(message: string) {
  window.dispatchEvent(new CustomEvent("lj-toast", { detail: message }));
}

type ToastItem = { id: number; message: string; leaving?: boolean };

export default function ToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    let counter = 0;
    function onToast(e: Event) {
      const message = (e as CustomEvent).detail as string;
      const id = ++counter;
      setToasts((t) => [...t, { id, message }]);
      setTimeout(() => {
        setToasts((t) => t.map((x) => (x.id === id ? { ...x, leaving: true } : x)));
      }, 3000);
      setTimeout(() => {
        setToasts((t) => t.filter((x) => x.id !== id));
      }, 3200);
    }
    window.addEventListener("lj-toast", onToast);
    return () => window.removeEventListener("lj-toast", onToast);
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div className="toast-stack">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.leaving ? "leaving" : ""}`}>
          <svg className="check-draw" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="10" />
            <path d="M7.5 12.5l3 3 6-6.5" />
          </svg>
          {t.message}
        </div>
      ))}
    </div>
  );
}
