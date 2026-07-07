"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconJet, IconMenu } from "./Icons";

export default function Nav() {
  const pathname = usePathname();
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    supabaseBrowser.auth.getSession().then(({ data }) => {
      setLoggedIn(!!data.session);
    });
    const { data: listener } = supabaseBrowser.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(!!session);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    function onScroll() {
      setScrolled(window.scrollY > 8);
    }
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu whenever the route changes
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  const isActive = (href: string) => pathname === href;

  return (
    <nav className={`nav ${scrolled ? "scrolled" : ""}`}>
      <Link href="/" className="nav-brand">
        <span className="jet-mark" style={{ width: 26, height: 26, borderRadius: 8, background: "var(--accent)", color: "#fff", display: "grid", placeItems: "center" }}>
          <IconJet />
        </span>
        ListJet
      </Link>

      <button
        className="nav-mobile-toggle"
        onClick={() => setMobileOpen((v) => !v)}
        aria-label={mobileOpen ? "Close menu" : "Open menu"}
      >
        <IconMenu />
      </button>

      <div className={`nav-links ${mobileOpen ? "open" : ""}`}>
        {loggedIn ? (
          <>
            <Link href="/#how" className={isActive("/#how") ? "active-link" : ""}>How it works</Link>
            <Link href="/docs" className={isActive("/docs") ? "active-link" : ""}>Docs</Link>
            <ThemeToggle />
            <Link href="/dashboard" className="btn btn-primary btn-sm">Dashboard</Link>
          </>
        ) : (
          <>
            <Link href="/tool" className={isActive("/tool") ? "active-link" : ""}>Try it</Link>
            <Link href="/#how">How it works</Link>
            <Link href="/pricing" className={isActive("/pricing") ? "active-link" : ""}>Pricing</Link>
            <Link href="/docs" className={isActive("/docs") ? "active-link" : ""}>Docs</Link>
            <ThemeToggle />
            <Link href="/auth">Log in</Link>
            <Link href="/auth" className="btn btn-primary btn-sm">Get started</Link>
          </>
        )}
      </div>
    </nav>
  );
}
