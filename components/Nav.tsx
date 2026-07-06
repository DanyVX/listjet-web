"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import ThemeToggle from "./ThemeToggle";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { IconJet } from "./Icons";

export default function Nav() {
  const [loggedIn, setLoggedIn] = useState<boolean | null>(null);
  const [scrolled, setScrolled] = useState(false);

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

  return (
    <nav className={`nav ${scrolled ? "scrolled" : ""}`}>
      <Link href="/" className="nav-brand"><span className="jet-mark" style={{ width: 26, height: 26, borderRadius: 8, background: "var(--accent)", color: "#fff", display: "grid", placeItems: "center" }}><IconJet /></span>ListJet</Link>
      <div className="nav-links">
        {loggedIn ? (
          <>
            <Link href="/#how">Product</Link>
            <Link href="/docs">Docs</Link>
            <ThemeToggle />
            <Link href="/dashboard" className="btn btn-primary btn-sm">Dashboard</Link>
          </>
        ) : (
          <>
            <Link href="/tool">Tool</Link>
            <Link href="/#how">Product</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/docs">Docs</Link>
            <ThemeToggle />
            <Link href="/auth" className="btn btn-primary btn-sm">Log in</Link>
          </>
        )}
      </div>
    </nav>
  );
}
