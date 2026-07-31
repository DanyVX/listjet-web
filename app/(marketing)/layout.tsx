"use client";

import Nav from "@/components/Nav";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SUPPORT_EMAIL, supportMailto } from "@/lib/site";

// Auth screens (/login, /signup) are deliberately chromeless: no marketing
// nav, no shared footer. They're a focused, single-purpose destination —
// not a form dropped into the marketing shell — so AuthForm owns the whole
// viewport instead.
const CHROMELESS_ROUTES = ["/login", "/signup"];

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (CHROMELESS_ROUTES.includes(pathname)) return <>{children}</>;

  return (
    <>
      <Nav />
      {children}
      <footer className="footer">
        <div className="container footer-grid">
          <div>
            <div className="nav-brand" style={{ marginBottom: "0.5rem" }}>ListJet</div>
            <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", maxWidth: 240, lineHeight: 1.5 }}>
              Bulk eBay listing generation for sellers who move volume.
            </p>
          </div>
          <div className="footer-col">
            <h4>Product</h4>
            <Link href="/#how">How it works</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/docs">Documentation</Link>
            <Link href="/changelog">Changelog</Link>
          </div>
          <div className="footer-col">
            <h4>Resources</h4>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Create account</Link>
            <a href="https://x.com/listjet" target="_blank" rel="noopener noreferrer">Twitter / X</a>
          </div>
          <div className="footer-col">
            <h4>Contact</h4>
            <a href="https://wa.me/14195737201" target="_blank" rel="noopener noreferrer">WhatsApp: +1 (419) 573-7201</a>
            <a href={supportMailto()}>{SUPPORT_EMAIL}</a>
          </div>
          <div className="footer-col">
            <h4>Legal</h4>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/refund-policy">Refund policy</Link>
          </div>
        </div>
        <div className="footer-base">
          <p>© 2026 ListJet. Built by a seller, for sellers.</p>
        </div>
      </footer>
    </>
  );
}
