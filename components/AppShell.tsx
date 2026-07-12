"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { PLAN_INFO, type PlanId } from "@/lib/plans";
import ThemeToggle from "./ThemeToggle";
import CommandPalette from "./CommandPalette";
import NotificationsPanel from "./NotificationsPanel";
import ToastHost from "./ToastHost";
import {
  IconGrid, IconList, IconDownload, IconCard, IconBook, IconMap,
  IconGear, IconChat, IconUser, IconLogout, IconMenu, IconBell,
  IconSearch, IconTag, IconChevronDown, IconTools, IconCheck,
} from "./Icons";

const NAV_MAIN = [
  { href: "/dashboard", label: "Dashboard", icon: <IconGrid /> },
  { href: "/listings", label: "Listings", icon: <IconList /> },
  { href: "/exports", label: "Exports", icon: <IconDownload /> },
];
const NAV_ACCOUNT = [
  { href: "/billing", label: "Billing & Usage", icon: <IconCard /> },
  { href: "/settings", label: "Settings", icon: <IconGear /> },
];
const NAV_RESOURCES = [
  { href: "/docs", label: "Documentation", icon: <IconBook /> },
  { href: "/roadmap", label: "Roadmap", icon: <IconMap />, soon: true },
  { href: "/feedback", label: "Feedback", icon: <IconChat />, soon: true },
];
const ALL_NAV = [...NAV_MAIN, ...NAV_ACCOUNT, ...NAV_RESOURCES, { href: "/tool", label: "Generate listings", icon: <IconTag /> }];

// Every tool ListJet ships lives here. Today there's one; the sidebar
// switcher is built to grow this list without further nav rework.
const TOOLS = [
  { id: "ebay-lister", name: "eBay Lister", desc: "Bulk eBay listing generator", active: true },
];

const NAV_SECTIONS = [
  { key: "workspace", label: "Workspace", items: NAV_MAIN },
  { key: "account", label: "Account", items: NAV_ACCOUNT },
  { key: "resources", label: "Resources", items: NAV_RESOURCES },
];

type ServiceState = "operational" | "degraded" | "down" | "unconfigured";
type StatusResponse = {
  overall: ServiceState;
  checkedAt: string;
  services: { name: string; state: ServiceState; detail: string }[];
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [displayName, setDisplayName] = useState<string>("");
  const [plan, setPlan] = useState<PlanId>("none");
  const [menuOpen, setMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toolSwitcherOpen, setToolSwitcherOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const navRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const sidebarToggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("lj_nav_collapsed");
      if (saved) setCollapsed(JSON.parse(saved));
    } catch {}
  }, []);

  function toggleSection(key: string) {
    setCollapsed((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try { localStorage.setItem("lj_nav_collapsed", JSON.stringify(next)); } catch {}
      return next;
    });
  }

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
        .select("plan")
        .eq("id", data.session.user.id)
        .single();
      if (row) setPlan(row.plan as PlanId);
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
        setToolSwitcherOpen(false);
        setStatusOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  async function logout() {
    await supabaseBrowser.auth.signOut();
    router.push("/");
    router.refresh();
  }

  // Mobile drawer: trap focus inside while open, hand focus back to the
  // toggle button on close. Only engages when the drawer is actually
  // acting as a modal (sidebarOpen is only ever set true by the mobile
  // hamburger button).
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
  const currentLabel = ALL_NAV.find((i) => i.href === pathname)?.label;

  useEffect(() => {
    const container = navRef.current;
    if (!container) return;
    const activeEl = container.querySelector<HTMLElement>(".nav-item.active");
    if (activeEl) {
      setIndicator({ top: activeEl.offsetTop, height: activeEl.offsetHeight });
    } else {
      setIndicator(null);
    }
  }, [pathname]);

  function NavLink({ item }: { item: { href: string; label: string; icon: React.ReactNode; soon?: boolean } }) {
    const active = pathname === item.href;
    return (
      <Link href={item.href} className={`nav-item ${active ? "active" : ""}`} onClick={() => setSidebarOpen(false)}>
        <span className="nav-ico">{item.icon}</span>
        {item.label}
        {item.soon && <span className="soon">Soon</span>}
      </Link>
    );
  }

  return (
    <div className="app">
      <ToastHost />
      <CommandPalette open={cmdkOpen} onClose={() => setCmdkOpen(false)} />

      {sidebarOpen && <div className="scrim" onClick={() => setSidebarOpen(false)} />}
      <aside
        className={`sidebar ${sidebarOpen ? "open" : ""}`}
        ref={sidebarRef}
        role={sidebarOpen ? "dialog" : undefined}
        aria-modal={sidebarOpen ? true : undefined}
        aria-label={sidebarOpen ? "Navigation" : undefined}
      >
        <div className="sidebar-brand">
          <span className="jet-mark"><img src="/logo-mark.png" alt="" width={26} height={26} /></span>
          ListJet
        </div>

        <div className="tool-switcher-wrap">
          <button
            className="tool-switcher"
            onClick={() => setToolSwitcherOpen((v) => !v)}
            aria-expanded={toolSwitcherOpen}
          >
            <span className="tool-switcher-ico"><IconTools /></span>
            <span className="tool-switcher-name">{TOOLS.find((t) => t.active)?.name}</span>
            <span className={`section-chevron ${toolSwitcherOpen ? "" : "closed"}`}><IconChevronDown /></span>
          </button>
          {toolSwitcherOpen && (
            <>
              <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={() => setToolSwitcherOpen(false)} />
              <div className="tool-menu">
                <div className="tool-menu-label">Tools</div>
                {TOOLS.map((t) => (
                  <div key={t.id} className={`tool-menu-item ${t.active ? "active" : ""}`}>
                    <div className="tmi-main">
                      <span className="tmi-name">{t.name}</span>
                      <span className="tmi-desc">{t.desc}</span>
                    </div>
                    {t.active && <IconCheck />}
                  </div>
                ))}
                <div className="tool-menu-item soon">
                  <div className="tmi-main">
                    <span className="tmi-name">More tools</span>
                    <span className="tmi-desc">Coming soon</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        <nav ref={navRef}>
          {indicator && (
            <span
              className="sidebar-indicator"
              style={{ transform: `translateY(${indicator.top}px)`, height: indicator.height }}
            />
          )}
          {NAV_SECTIONS.map((section) => (
            <div className="sidebar-section" key={section.key}>
              <button
                className="sidebar-section-label toggle"
                onClick={() => toggleSection(section.key)}
                aria-expanded={!collapsed[section.key]}
              >
                {section.label}
                <span className={`section-chevron ${collapsed[section.key] ? "closed" : ""}`}><IconChevronDown /></span>
              </button>
              <div className={`sidebar-section-items ${collapsed[section.key] ? "closed" : ""}`}>
                {section.items.map((i) => <NavLink key={i.href} item={i} />)}
              </div>
            </div>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-foot">
          <button type="button" className="kbd-hint" onClick={() => setCmdkOpen(true)}>
            <IconSearch />
            <span>Search</span>
            <span className="kbd" style={{ marginLeft: "auto" }}>⌘K</span>
          </button>
          <Link href="/settings" className="sidebar-account" onClick={() => setSidebarOpen(false)}>
            <span className="sidebar-account-avatar">{initial}</span>
            <span className="sidebar-account-info">
              <span className="sidebar-account-name">{name || "Account"}</span>
              <span className="sidebar-account-plan">
                {plan in PLAN_INFO ? PLAN_INFO[plan as PlanId].name : "Free"} plan
              </span>
            </span>
          </Link>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button
            className="icon-btn sidebar-toggle"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
            ref={sidebarToggleRef}
          >
            <IconMenu />
          </button>

          <div className="topbar-search" role="button" tabIndex={0} onClick={() => setCmdkOpen(true)}>
            <IconSearch />
            <span>Search listings, exports, documentation…</span>
            <span className="kbd">⌘K</span>
          </div>

          <div className="topbar-spacer" />

          <div className="status-wrap">
            <span
              className="status-chip"
              role="button"
              tabIndex={0}
              onClick={() => setStatusOpen((v) => !v)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setStatusOpen((v) => !v); }}
              aria-expanded={statusOpen}
            >
              <span className={`status-dot ${status?.overall ?? "unconfigured"}`} />
              {status?.overall === "operational" ? "All systems operational"
                : status?.overall === "degraded" ? "Degraded performance"
                : status?.overall === "down" ? "Service disruption"
                : "Checking status…"}
            </span>
            {statusOpen && (
              <>
                <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={() => setStatusOpen(false)} />
                <div className="status-menu">
                  <h4>System status</h4>
                  {status ? status.services.map((s) => (
                    <div className="status-line" key={s.name}>
                      <span>{s.name}</span>
                      <span className={s.state === "operational" ? "ok" : `ok ${s.state}`}>
                        <span className={`status-dot ${s.state}`} />
                        {s.state === "operational" ? "Operational" : s.state === "degraded" ? "Degraded" : s.state === "down" ? "Down" : "Not configured"}
                      </span>
                    </div>
                  )) : (
                    <div className="status-line"><span style={{ color: "var(--text-secondary)" }}>Checking…</span></div>
                  )}
                  {status && (
                    <p style={{ fontSize: "0.72rem", color: "var(--text-secondary)", marginTop: "0.5rem" }}>
                      Checked {new Date(status.checkedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                    </p>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="bell-wrap" style={{ position: "relative" }}>
            <button className="icon-btn" aria-label="Notifications" onClick={() => setNotifOpen((v) => !v)}><IconBell /></button>
            {notifOpen && <NotificationsPanel onClose={() => setNotifOpen(false)} />}
          </div>
          <ThemeToggle />

          <button className="avatar" onClick={() => setMenuOpen((v) => !v)} aria-label="Account">
            {initial}
          </button>
        </header>

        {menuOpen && (
          <>
            <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={() => setMenuOpen(false)} />
            <div className="menu">
              <div className="menu-head">
                <div className="mh-name">{name}</div>
                <div className="mh-plan">{plan in PLAN_INFO ? `${PLAN_INFO[plan as PlanId].name} plan` : email}</div>
              </div>
              <Link href="/settings" className="menu-item" onClick={() => setMenuOpen(false)}><IconUser /> Profile</Link>
              <Link href="/billing" className="menu-item" onClick={() => setMenuOpen(false)}><IconCard /> Billing &amp; Usage</Link>
              <Link href="/settings" className="menu-item" onClick={() => setMenuOpen(false)}><IconGear /> Settings</Link>
              <button className="menu-item danger" onClick={logout}><IconLogout /> Sign out</button>
            </div>
          </>
        )}

        <div className="app-canvas">
          <div className="app-inner page-enter" key={pathname}>
            {pathname !== "/dashboard" && (
              <div className="crumbs">
                <Link href="/dashboard">Dashboard</Link>
                {currentLabel && (
                  <>
                    <span className="sep">/</span>
                    <span className="current">{currentLabel}</span>
                  </>
                )}
              </div>
            )}
            {children}
            <footer className="app-foot">
              <span>ListJet v1.0.0</span>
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
