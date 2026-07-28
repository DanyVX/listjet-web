"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, PLAN_LIMITS, type PlanId } from "@/lib/plans";
import { useStore } from "@/lib/StoreContext";
import ThemeToggle from "./ThemeToggle";
import CommandPalette from "./CommandPalette";
import NotificationsPanel from "./NotificationsPanel";
import ToastHost from "./ToastHost";
import {
  IconGrid, IconList, IconDownload, IconCard, IconBook, IconMap,
  IconGear, IconChat, IconUser, IconLogout, IconMenu, IconBell,
  IconSearch, IconTag, IconStore, IconChevronDown, IconPlus, IconCheck,
  IconLayers, IconTools,
} from "./Icons";

// Nothing on screen told the user which marketplace their current store
// was on — the store switcher showed only the store name. That's what
// made the US-only Motors/General dropdown on /tool read as if it should
// contain a UK option: there was no visible signal you were already on a
// UK store, only a field literally labeled "Marketplace" that didn't have
// UK in it (it isn't a marketplace selector — that's the store itself;
// see the site_id fallback logic in app/tool/page.tsx).
function marketplaceLabel(marketplace: string): string {
  if (marketplace === "EBAY_GB") return "eBay UK";
  if (marketplace === "EBAY_US") return "eBay US";
  return marketplace;
}

const NAV_GROUPS: {
  key: string;
  label: string | null;
  items: { href: string; label: string; icon: React.ReactNode; soon?: boolean }[];
}[] = [
  {
    key: "workspace",
    label: null,
    items: [
      { href: "/dashboard", label: "Overview", icon: <IconGrid /> },
      { href: "/stores", label: "Stores", icon: <IconStore /> },
      { href: "/tool", label: "Generate", icon: <IconTag /> },
      { href: "/categories", label: "Categories", icon: <IconTools /> },
      { href: "/inventory", label: "Inventory", icon: <IconLayers /> },
      { href: "/listings", label: "Listings", icon: <IconList /> },
      { href: "/exports", label: "Exports", icon: <IconDownload /> },
    ],
  },
  {
    key: "account",
    label: "Account",
    items: [
      { href: "/billing", label: "Billing", icon: <IconCard /> },
      { href: "/settings", label: "Settings", icon: <IconGear /> },
    ],
  },
  {
    key: "resources",
    label: "Resources",
    items: [
      { href: "/docs", label: "Documentation", icon: <IconBook /> },
      { href: "/roadmap", label: "Roadmap", icon: <IconMap />, soon: true },
      { href: "/feedback", label: "Feedback", icon: <IconChat />, soon: true },
    ],
  },
];

type ServiceState = "operational" | "degraded" | "down" | "unconfigured";
type StatusResponse = {
  overall: ServiceState;
  checkedAt: string;
  services: { name: string; state: ServiceState; detail: string }[];
};

const STATE_LABEL: Record<ServiceState, string> = {
  operational: "Operational",
  degraded: "Degraded",
  down: "Down",
  unconfigured: "Not configured",
};

export default function AppShell({
  children,
  title,
  actions,
}: {
  children: React.ReactNode;
  /** Page name shown in the workspace header. */
  title?: string;
  /** Optional page-level actions rendered on the right side of the header. */
  actions?: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [displayName, setDisplayName] = useState<string>("");
  const [plan, setPlan] = useState<PlanId>("none");
  const [used, setUsed] = useState<number | null>(null);
  const { stores, currentStore, setCurrentStore, loading: storesLoading } = useStore();
  const [storeMenuOpen, setStoreMenuOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let cancelled = false;
    async function checkStatus() {
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        const data = await res.json();
        if (!cancelled) setStatus(data);
      } catch {
        if (!cancelled) {
          setStatus({
            overall: "down",
            checkedAt: new Date().toISOString(),
            services: [{ name: "Status check", state: "down", detail: "Couldn't reach the status endpoint." }],
          });
        }
      }
    }
    checkStatus();
    const interval = setInterval(checkStatus, 60_000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push("/login");
        return;
      }
      setEmail(data.session.user.email ?? "");
      setDisplayName((data.session.user.user_metadata?.display_name as string) ?? "");
      const { data: row } = await supabaseBrowser
        .from("users")
        .select("plan, listings_used_this_month")
        .eq("id", data.session.user.id)
        .single();
      if (row) {
        setPlan((row.plan as PlanId) in PLAN_LIMITS ? (row.plan as PlanId) : "none");
        setUsed(row.listings_used_this_month ?? 0);
      }
    });
  }, [router]);

  // Global ⌘K / Ctrl+K, Escape closes any open overlay
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((v) => !v);
      }
      if (e.key === "Escape") {
        setMenuOpen(false);
        setNotifOpen(false);
        setSidebarOpen(false);
        setStatusOpen(false);
        setStoreMenuOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function logout() {
    // Drop any saved tool draft so the next person to log in on this browser
    // never sees a stale "restore your draft?" prompt.
    try {
      Object.keys(window.localStorage)
        .filter((k) => k.startsWith("lj_tool_draft_"))
        .forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // storage unavailable — nothing to clean up
    }
    await supabaseBrowser.auth.signOut();
    router.push("/");
    router.refresh();
  }

  // Mobile drawer: trap focus inside while open, hand focus back to the
  // toggle button on close.
  useEffect(() => {
    if (!sidebarOpen) return;
    const container = sidebarRef.current;
    if (!container) return;
    const focusables = container.querySelectorAll<HTMLElement>(
      'a, button, [tabindex]:not([tabindex="-1"])'
    );
    focusables[0]?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Tab" || !container) return;
      const items = container.querySelectorAll<HTMLElement>(
        'a, button, [tabindex]:not([tabindex="-1"])'
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      sidebarToggleRef.current?.focus();
    };
  }, [sidebarOpen]);

  const name = displayName || (email ? email.split("@")[0] : "");
  const initial = (displayName[0] ?? email[0] ?? "U").toUpperCase();
  const limit = PLAN_LIMITS[plan];
  const usagePct = used !== null && limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const meterState = usagePct >= 95 ? "crit" : usagePct >= 80 ? "warn" : "";
  const currentLabel =
    title ??
    NAV_GROUPS.flatMap((g) => g.items).find((i) => i.href === pathname)?.label ??
    "ListJet";

  return (
    <div className="lj-app">
      <ToastHost />
      <CommandPalette open={cmdkOpen} onClose={() => setCmdkOpen(false)} />

      {sidebarOpen && <div className="lj-scrim" onClick={() => setSidebarOpen(false)} />}
      <aside
        className={`lj-sidebar ${sidebarOpen ? "open" : ""}`}
        ref={sidebarRef}
        role={sidebarOpen ? "dialog" : undefined}
        aria-modal={sidebarOpen ? true : undefined}
        aria-label={sidebarOpen ? "Navigation" : undefined}
      >
        <div className="lj-side-brand">
          <img src="/logo-mark.png" alt="" width={20} height={20} />
          ListJet
          <span className="lj-brand-ver">v2</span>
        </div>

        <div style={{ position: "relative", padding: "0 var(--lj-s3)", marginBottom: "var(--lj-s2)" }}>
          <button
            type="button"
            className="lj-side-item"
            style={{ width: "100%", justifyContent: "space-between" }}
            onClick={() => setStoreMenuOpen((v) => !v)}
            aria-expanded={storeMenuOpen}
            aria-haspopup="menu"
          >
            <span style={{ display: "flex", alignItems: "center", gap: "var(--lj-s2)", overflow: "hidden" }}>
              <IconStore />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {currentStore?.name ?? (storesLoading ? "Loading…" : "No store yet")}
              </span>
              {currentStore && (
                <span className="lj-badge lj-badge-neutral plain" style={{ flex: "0 0 auto" }}>
                  {marketplaceLabel(currentStore.marketplace)}
                </span>
              )}
            </span>
            <IconChevronDown />
          </button>
          {storeMenuOpen && (
            <>
              <div className="lj-layer-scrim" onClick={() => setStoreMenuOpen(false)} />
              <div className="lj-pop" role="menu" style={{ top: "calc(100% + 4px)", left: 0, right: 0 }}>
                {stores.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className="lj-menu-item"
                    role="menuitem"
                    onClick={() => { setCurrentStore(s); setStoreMenuOpen(false); }}
                  >
                    <IconStore />
                    <span style={{ flex: 1, textAlign: "left", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                      {s.name}
                    </span>
                    <span className="lj-badge lj-badge-neutral plain" style={{ flex: "0 0 auto" }}>
                      {marketplaceLabel(s.marketplace)}
                    </span>
                    {currentStore?.id === s.id && <IconCheck />}
                  </button>
                ))}
                <Link href="/stores" className="lj-menu-item" role="menuitem" onClick={() => setStoreMenuOpen(false)}>
                  <IconPlus /> Manage stores
                </Link>
              </div>
            </>
          )}
        </div>

        <nav className="lj-side-nav">
          {NAV_GROUPS.map((group) => (
            <div className="lj-side-group" key={group.key}>
              {group.label && <div className="lj-side-label">{group.label}</div>}
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`lj-side-item ${pathname === item.href ? "active" : ""}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <span className="lj-side-ico">{item.icon}</span>
                  {item.label}
                  {item.soon && <span className="lj-side-soon">Soon</span>}
                </Link>
              ))}
            </div>
          ))}
        </nav>

        <div className="lj-side-spacer" />

        <Link href="/billing" className="lj-side-usage" onClick={() => setSidebarOpen(false)}>
          <div className="lj-side-usage-row">
            <span>{PLAN_INFO[plan].name} plan</span>
            <span>
              {used !== null ? (
                <><strong className="lj-mono">{used.toLocaleString()}</strong> / {limit.toLocaleString()}</>
              ) : "—"}
            </span>
          </div>
          <div className="lj-meter">
            <span className={meterState} style={{ width: `${usagePct}%` }} />
          </div>
        </Link>

        <div style={{ position: "relative" }}>
          <button className="lj-side-user" onClick={() => setMenuOpen((v) => !v)} aria-expanded={menuOpen} aria-haspopup="menu">
            <span className="lj-avatar">{initial}</span>
            <span className="lj-side-user-info">
              <span className="lj-side-user-name">{name || "Account"}</span>
              <span className="lj-side-user-plan">{email}</span>
            </span>
          </button>
          {menuOpen && (
            <>
              <div className="lj-layer-scrim" onClick={() => setMenuOpen(false)} />
              <div className="lj-pop" role="menu" style={{ bottom: "calc(100% + 6px)", left: 0, right: 0, transformOrigin: "bottom left" }}>
                <div className="lj-menu-head">
                  <div className="lj-menu-name">{name || "Account"}</div>
                  <div className="lj-menu-sub">{PLAN_INFO[plan].name} plan</div>
                </div>
                <Link href="/settings" className="lj-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}><IconUser /> Profile</Link>
                <Link href="/billing" className="lj-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}><IconCard /> Billing &amp; usage</Link>
                <Link href="/settings" className="lj-menu-item" role="menuitem" onClick={() => setMenuOpen(false)}><IconGear /> Settings</Link>
                <button className="lj-menu-item danger" role="menuitem" onClick={logout}><IconLogout /> Sign out</button>
              </div>
            </>
          )}
        </div>
      </aside>

      <div className="lj-main">
        <header className="lj-header">
          <button
            className="lj-icon-btn lj-menu-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            ref={sidebarToggleRef}
          >
            <IconMenu />
          </button>

          <div className="lj-header-title">{currentLabel}</div>

          <div className="lj-header-actions">
            {actions}
            {actions && <span className="lj-header-sep" />}

            <div style={{ position: "relative" }}>
              <button
                className="lj-status-btn"
                onClick={() => setStatusOpen((v) => !v)}
                aria-expanded={statusOpen}
                aria-label="System status"
              >
                <span className={`lj-status-dot ${status?.overall ?? "unconfigured"}`} />
                <span className="lj-status-text">
                  {status?.overall === "operational" ? "Operational"
                    : status?.overall === "degraded" ? "Degraded"
                    : status?.overall === "down" ? "Disruption"
                    : "Checking…"}
                </span>
              </button>
              {statusOpen && (
                <>
                  <div className="lj-layer-scrim" onClick={() => setStatusOpen(false)} />
                  <div className="lj-pop" style={{ top: "calc(100% + 6px)", right: 0, width: 240 }}>
                    {status ? status.services.map((s) => (
                      <div className="lj-status-pop-row" key={s.name}>
                        <span>{s.name}</span>
                        <span className="lj-status-pop-state">
                          <span className={`lj-status-dot ${s.state}`} />
                          {STATE_LABEL[s.state]}
                        </span>
                      </div>
                    )) : (
                      <div className="lj-status-pop-row"><span>Checking…</span></div>
                    )}
                    {status && (
                      <div className="lj-status-pop-foot">
                        Checked {new Date(status.checkedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            <button className="lj-search-btn" onClick={() => setCmdkOpen(true)}>
              <IconSearch />
              <span>Search…</span>
              <span className="lj-kbd">⌘K</span>
            </button>

            <button className="lj-icon-btn" aria-label="Notifications" onClick={() => setNotifOpen((v) => !v)}>
              <IconBell />
            </button>
            <ThemeToggle />
          </div>
        </header>

        {notifOpen && <NotificationsPanel onClose={() => setNotifOpen(false)} />}

        <div className="lj-canvas">
          <div className="lj-page lj-page-enter" key={pathname}>
            {children}
            <footer className="lj-foot">
              <span>ListJet v2.0</span>
              <Link href="/docs">Documentation</Link>
              <Link href="/privacy">Privacy</Link>
              <Link href="/terms">Terms</Link>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
