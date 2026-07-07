import Nav from "@/components/Nav";
import Link from "next/link";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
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
          </div>
          <div className="footer-col">
            <h4>Resources</h4>
            <Link href="/auth">Log in</Link>
            <Link href="/auth">Create account</Link>
            <a href="https://x.com/listjet" target="_blank" rel="noopener noreferrer">Twitter / X</a>
            <a href="https://github.com/DanyVX" target="_blank" rel="noopener noreferrer">GitHub</a>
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
