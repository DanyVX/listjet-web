"use client";

import { useEffect, useRef, useState } from "react";

// Debounced localStorage autosave for in-progress form state, so a crashed
// tab or an accidental refresh doesn't lose what the user was setting up.
// Returns the restored snapshot (if any) once on mount, plus a clear()
// to drop the save once it's been consumed (e.g. after a successful run).
//
// options.isEmpty lets the caller declare when a value is "nothing worth
// restoring" (e.g. an untouched default form). Empty values are never
// written — and any existing save is removed — so a fresh login never sees
// a stale "restore your draft?" prompt for a form the user never filled in.
export function useAutosave<T>(
  key: string,
  value: T,
  delayMs = 800,
  options?: { isEmpty?: (v: T) => boolean }
) {
  const [restored, setRestored] = useState<T | null>(null);
  const [restoredAt, setRestoredAt] = useState<number | null>(null);
  const loadedRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isEmpty = options?.isEmpty;

  // Restore on mount — and again if the key changes (e.g. the user id
  // loads in after first render and the key becomes user-scoped). A saved
  // draft that is "empty" (untouched defaults) is ignored and cleaned up.
  useEffect(() => {
    loadedRef.current = false;
    setRestored(null);
    setRestoredAt(null);
    try {
      const raw = window.localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as { value: T; at: number };
        if (isEmpty?.(parsed.value)) {
          window.localStorage.removeItem(key);
        } else {
          setRestored(parsed.value);
          setRestoredAt(parsed.at);
        }
      }
    } catch {
      // corrupt/unavailable storage — just skip restore
    } finally {
      loadedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Debounced save on every change, once the initial restore attempt is done
  // (avoids immediately re-saving the just-restored snapshot as "new").
  useEffect(() => {
    if (!loadedRef.current) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      try {
        // Never persist an untouched/default form — that's exactly what
        // caused stale restore prompts on a fresh login.
        if (isEmpty?.(value)) {
          window.localStorage.removeItem(key);
          return;
        }
        window.localStorage.setItem(key, JSON.stringify({ value, at: Date.now() }));
      } catch {
        // storage full/unavailable — autosave just silently skips this tick
      }
    }, delayMs);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, JSON.stringify(value), delayMs]);

  function clear() {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    setRestored(null);
    setRestoredAt(null);
  }

  function dismissRestored() {
    setRestored(null);
    setRestoredAt(null);
  }

  return { restored, restoredAt, clear, dismissRestored };
}
