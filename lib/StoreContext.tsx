"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

export type Store = {
  id: string;
  name: string;
  marketplace: string;
  country: string;
  currency: string;
  site_id: string;
  ebay_seller_username: string | null;
  status: "active" | "archived";
  created_at: string;
  /** Per-store pre-fill for the generation form. null = never configured,
   *  in which case /tool falls back to its own hardcoded defaults. */
  generation_defaults: Record<string, unknown> | null;
};

const CURRENT_STORE_KEY = "lj_current_store_id";

type StoreContextValue = {
  stores: Store[];
  currentStore: Store | null;
  setCurrentStore: (store: Store) => void;
  loading: boolean;
  /** Re-fetch the store list — call after creating, renaming, or archiving a store. */
  refresh: () => Promise<void>;
};

const StoreContext = createContext<StoreContextValue | null>(null);

/**
 * Provides the logged-in user's stores app-wide. Mounted once in the root
 * layout (app/layout.tsx), NOT inside AppShell — every authenticated page
 * (app/tool/page.tsx, app/dashboard/page.tsx, etc.) is a single flat
 * component that builds its own JSX and passes it to <AppShell> as
 * children, so a provider mounted *inside* AppShell would only be visible
 * to that JSX, never to the page component's own top-level hook calls.
 * Mounting at the root makes every page component itself a descendant.
 *
 * Does its own auth-session detection rather than relying on AppShell's —
 * it needs to work (as an empty store list) on logged-out marketing pages
 * too, and AppShell's session effect isn't guaranteed to run first.
 */
export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [currentStoreId, setCurrentStoreIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const userIdRef = useRef<string | null>(null);

  const fetchStores = useCallback(async (uid: string | null) => {
    if (!uid) {
      setStores([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabaseBrowser
      .from("stores")
      .select("*")
      .eq("status", "active")
      .order("created_at", { ascending: true });
    setStores((data as Store[] | null) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id ?? null;
      userIdRef.current = uid;
      setUserId(uid);
      fetchStores(uid);
    });

    // Refetch on sign-in/sign-out, but not on every token refresh event —
    // onAuthStateChange fires for those too, and re-fetching stores on an
    // unchanged user would just be wasted requests.
    const { data: sub } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      const uid = session?.user.id ?? null;
      if (uid !== userIdRef.current) {
        userIdRef.current = uid;
        setUserId(uid);
        fetchStores(uid);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [fetchStores]);

  // Restore the last-selected store from localStorage once stores load;
  // fall back to the first store if the saved id is stale, gone (archived
  // elsewhere), or missing.
  useEffect(() => {
    if (stores.length === 0) {
      setCurrentStoreIdState(null);
      return;
    }
    setCurrentStoreIdState((prev) => {
      if (prev && stores.some((s) => s.id === prev)) return prev;
      let saved: string | null = null;
      try {
        saved = window.localStorage.getItem(CURRENT_STORE_KEY);
      } catch {
        // storage unavailable — fall back to the first store
      }
      return saved && stores.some((s) => s.id === saved) ? saved : stores[0].id;
    });
  }, [stores]);

  function setCurrentStore(store: Store) {
    setCurrentStoreIdState(store.id);
    try {
      window.localStorage.setItem(CURRENT_STORE_KEY, store.id);
    } catch {
      // storage unavailable — selection just won't persist across reloads
    }
  }

  const currentStore = stores.find((s) => s.id === currentStoreId) ?? null;

  const value: StoreContextValue = {
    stores,
    currentStore,
    setCurrentStore,
    loading,
    refresh: () => fetchStores(userId),
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

/** Read the current store selection. Must be used under <StoreProvider> (mounted in app/layout.tsx). */
export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useStore() must be used within <StoreProvider> — check app/layout.tsx");
  }
  return ctx;
}
