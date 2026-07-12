import Link from "next/link";
import { IconSearch } from "@/components/Icons";

export default function NotFound() {
  return (
    <main className="state-screen">
      <div className="container-narrow">
        <div className="state-icon"><IconSearch /></div>
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Error 404</div>
        <h1 className="h1" style={{ marginBottom: "0.75rem" }}>
          <span className="hollow">Page not</span> <span className="filled">found.</span>
        </h1>
        <p className="sub">
          The page you&apos;re looking for doesn&apos;t exist, moved, or the
          link was mistyped. Everything else is right where you left it.
        </p>
        <div className="state-actions">
          <Link href="/" className="btn btn-primary btn-lg">Back home</Link>
          <Link href="/dashboard" className="btn btn-secondary btn-lg">Go to workspace</Link>
        </div>
      </div>
    </main>
  );
}
