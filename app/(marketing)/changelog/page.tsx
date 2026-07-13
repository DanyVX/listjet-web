import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Changelog — ListJet",
  description: "Product updates and fixes shipped to ListJet, newest first.",
  path: "/changelog",
});

// Entries come from the actual development history — keep them honest and
// user-facing. Add new releases to the top.
const releases: { date: string; title: string; items: string[] }[] = [
  {
    date: "July 13, 2026",
    title: "Rebalanced plan limits",
    items: [
      "Plan allowances rebalanced ahead of launch: Free 25/mo (5/day), Starter 600/mo (60/day), Professional 1,600/mo (160/day), Business 3,000/mo (300/day)",
      "Prices unchanged — from $19/mo you get 2× the listings of any comparable tool at the same price",
      "Existing subscribers keep their current price; new limits apply to all future generations",
    ],
  },
  {
    date: "July 10, 2026",
    title: "New pricing with a free plan",
    items: [
      "Free plan: 100 listings/month (10/day), no card required — every account starts here",
      "New paid tiers: Starter $19 (5,000/mo), Professional $49 (25,000/mo), Business $99 (50,000/mo)",
      "Enterprise plans from $249/mo with custom limits — contact us",
      "Daily generation caps per plan, resetting at midnight UTC",
    ],
  },
  {
    date: "July 9, 2026",
    title: "Site audit fixes",
    items: [
      "Dedicated log in and sign up pages, plus a full password-reset flow",
      "Forgot password? link on the login form",
      "FAQ now also on the homepage, reordered to answer account-safety questions first",
      "Downloadable sample CSV so you can see the output before signing up",
      "Per-page SEO metadata, canonical tags, and structured data across the site",
      "Clearer docs: ZIP field, source buffer explained, common eBay upload errors",
    ],
  },
  {
    date: "July 8, 2026",
    title: "Polish and account personalization",
    items: [
      "ListJet now asks for your name at signup and greets you with it across the app",
      "New ListJet logo in the favicon, sidebar, and navigation",
      "Live system status indicator in the app",
      "Collapsible sidebar navigation groups and refreshed dashboard density",
      "Fixed error toasts showing a success checkmark",
      "Fixed billing page button sizing and active-plan badge overlap",
    ],
  },
  {
    date: "July 7, 2026",
    title: "Launch-readiness hardening",
    items: [
      "Fixed a row-level security gap and tightened webhook idempotency",
      "Working subscription cancellation flow from Billing & Usage",
      "Accessibility pass: skip link, reduced-motion support",
      "Search-engine groundwork: sitemap, robots rules, structured data, OG image",
    ],
  },
  {
    date: "July 6, 2026",
    title: "ListJet goes live",
    items: [
      "First public release: search any eBay seller, price with your own formula, export an upload-ready eBay CSV",
      "Starter, Pro, and Max plans billed through Paddle",
    ],
  },
];

export default function Changelog() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container-narrow docs-content">
        <h1 className="h2" style={{ marginBottom: "0.5rem" }}>Changelog</h1>
        <p style={{ color: "var(--text-secondary)", marginBottom: "2.5rem" }}>
          What&apos;s shipped, newest first.
        </p>

        {releases.map((r) => (
          <section key={r.date} style={{ marginBottom: "2.25rem" }}>
            <p
              style={{
                fontSize: "0.78rem",
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--text-secondary)",
                fontWeight: 600,
                marginBottom: "0.25rem",
              }}
            >
              {r.date}
            </p>
            <h2 style={{ marginTop: 0 }}>{r.title}</h2>
            <ul>
              {r.items.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </main>
  );
}
