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
  IconJet, IconSearch, IconTag,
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

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [email, setEmail] = useState<string>("");
  const [plan, setPlan] = useState<PlanId>("none");
  const [menuOpen, setMenuOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [cmdkOpen, setCmdkOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState<{ top: number; height: number } | null>(null);

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(async ({ data }) => {
      if (!data.session) {
        router.push("/auth");
        return;
      }
      setEmail(data.session.user.email ?? "");
      const { data: row } = await supabaseBrowser
        .from("users")
        .select("plan")
        .eq("id", data.session.user.id)
        .single();
      if (row) setPlan(row.plan as PlanId);
    });
  }, [router]);

  // Global ⌘K / Ctrl+K
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdkOpen((v) => !v);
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

  const initial = (email[0] ?? "U").toUpperCase();
  const name = email ? email.split("@")[0] : "";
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
      <aside className={`sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-brand">
          <span className="jet-mark"><IconJet /></span>
          ListJet
        </div>

        <nav ref={navRef}>
          {indicator && (
            <span
              className="sidebar-indicator"
              style={{ transform: `translateY(${indicator.top}px)`, height: indicator.height }}
            />
          )}
          <div className="sidebar-section-label">Workspace</div>
          {NAV_MAIN.map((i) => <NavLink key={i.href} item={i} />)}
          <div className="sidebar-section-label">Account</div>
          {NAV_ACCOUNT.map((i) => <NavLink key={i.href} item={i} />)}
          <div className="sidebar-section-label">Resources</div>
          {NAV_RESOURCES.map((i) => <NavLink key={i.href} item={i} />)}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-foot">
          <div className="kbd-hint" role="button" tabIndex={0} onClick={() => setCmdkOpen(true)} style={{ cursor: "pointer" }}>
            <IconSearch />
            <span>Search</span>
            <span className="kbd" style={{ marginLeft: "auto" }}>⌘K</span>
          </div>
          <div className="sidebar-version">ListJet <b>v1.0.0</b></div>
        </div>
      </aside>

      <div className="app-main">
        <header className="topbar">
          <button className="icon-btn sidebar-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <IconMenu />
          </button>

          <div className="topbar-search" role="button" tabIndex={0} onClick={() => setCmdkOpen(true)}>
            <IconSearch />
            <span>Search listings, exports, documentation…</span>
            <span className="kbd">⌘K</span>
          </div>

          <div className="topbar-spacer" />

          <div className="status-wrap">
            <span className="status-chip" onClick={() => setStatusOpen((v) => !v)}>
              <span className="status-dot" /> All systems operational
            </span>
            {statusOpen && (
              <>
                <div style={{ position: "fixed", inset: 0, zIndex: 35 }} onClick={() => setStatusOpen(false)} />
                <div className="status-menu">
                  <h4>System status</h4>
                  <div className="status-line"><span>Application</span><span className="ok"><span className="status-dot" /> Operational</span></div>
                  <div className="status-line"><span>eBay API</span><span className="ok"><span className="status-dot" /> Operational</span></div>
                  <div className="status-line"><span>Database</span><span className="ok"><span className="status-dot" /> Operational</span></div>
                </div>
              </>
            )}
          </div>

          <div className="topbar-div" />

          <div className="topbar-meta">
            <span className="tm-label">Last sync</span>
            <span className="tm-value">Just now</span>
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
                <div className="mh-plan">{plan === "none" ? email : `${PLAN_INFO[plan].name} plan`}</div>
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
              <span className="status-chip"><span className="status-dot" /> Status</span>
            </footer>
          </div>
        </div>
      </div>
    </div>
  );
}
