import Link from "next/link";

export default function NotFound() {
  return (
    <main className="section" style={{ minHeight: "70vh", display: "grid", placeItems: "center", textAlign: "center" }}>
      <div className="container-narrow">
        <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>Error 404</div>
        <h1 className="h1" style={{ marginBottom: "0.75rem" }}>
          <span className="hollow">Page not</span> <span className="filled">found.</span>
        </h1>
        <p className="sub" style={{ marginBottom: "2rem" }}>
          The page you&apos;re looking for doesn&apos;t exist or has moved.
        </p>
        <div style={{ display: "flex", gap: "1rem", justifyContent: "center", flexWrap: "wrap" }}>
          <Link href="/" className="btn btn-primary btn-lg">Back home</Link>
          <Link href="/dashboard" className="btn btn-secondary btn-lg">Go to workspace</Link>
        </div>
      </div>
    </main>
  );
}
