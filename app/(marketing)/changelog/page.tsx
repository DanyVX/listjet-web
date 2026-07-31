import Reveal from "@/components/Reveal";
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
    date: "July 31, 2026",
    title: "Preview before you export, store defaults, and background runs",
    items: [
      "Preview every listing before the CSV exists — read the titles, prices and photos, edit any title inline with a live character count, then press Generate CSV when you're happy",
      "Large batches now run in the background: start a run of several hundred listings, close the tab, and come back to it finished",
      "Save your pricing, shipping and returns settings as defaults for a store, so every run starts from your numbers instead of ours",
      "Free plan daily cap is 10 listings a day (25 a month). Paid plans still have no separate daily cap — run the whole month in one batch if you want",
      "Fixed a bug where batches above roughly 20 items could hang instead of finishing",
    ],
  },
  {
    date: "July 24, 2026",
    title: "Multi-store support, UK marketplace, and live inventory",
    items: [
      "Run multiple eBay stores from one account — each store keeps its own supplier, pricing, and dedupe history, so nothing mixes between them; billing scales with how many stores you add",
      "List on eBay UK alongside eBay US, with UK categories, GBP pricing, and postcode validation built in",
      "New Inventory page for every store: listings ListJet generated, plus anything you've added yourself",
      "Edit a live listing's price, quantity, photos, shipping, returns, and location, then download a ready-to-upload Revise CSV — fields eBay treats as fixed (identity, category, format, condition) stay locked",
      "As always: ListJet never connects to or logs into your eBay account — everything is CSV in, CSV out",
    ],
  },
  {
    date: "July 21, 2026",
    title: "Daily caps now match your monthly allowance",
    items: [
      "Every plan's daily generation cap now equals its full monthly allowance — run an entire month's listings in a single day if you want, instead of waiting on a lower daily ceiling",
      "Applies automatically to every plan, no action needed",
    ],
  },
  {
    date: "July 13, 2026",
    title: "Rebalanced plan limits",
    items: [
      "Every plan now lists a clear monthly allowance and daily cap: Free 25/mo (5/day), Starter 600/mo (60/day), Professional 1,600/mo (160/day), Business 3,000/mo (300/day)",
      "Prices unchanged — from $19/mo you get 2× the listings of any comparable tool at the same price",
      "Existing subscribers keep their current price; the new limits applied automatically, no action needed",
    ],
  },
  {
    date: "July 10, 2026",
    title: "New pricing with a free plan",
    items: [
      "New Free plan: 100 listings/month (10/day), no card required — every account starts here",
      "New paid tiers: Starter $19/mo (5,000 listings), Professional $49/mo (25,000 listings), Business $99/mo (50,000 listings)",
      "Enterprise plans from $249/mo with custom limits — contact us",
      "Every plan now includes a daily generation cap, resetting at midnight UTC",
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
      "Improved search visibility with per-page SEO metadata, canonical tags, and structured data across the site",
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
      "Collapsible sidebar navigation groups and a cleaner, more compact dashboard layout",
      "Error messages now show the correct icon instead of a success checkmark",
      "Fixed button sizing and layout overlap on the Billing & Usage page",
    ],
  },
  {
    date: "July 7, 2026",
    title: "Launch-readiness hardening",
    items: [
      "Reliability and security hardening across account data and billing",
      "Subscription cancellation from Billing & Usage now works as expected",
      "Improved accessibility with a skip-to-content link and support for reduced motion",
      "Improved search-engine visibility with a sitemap, robots rules, structured data, and social preview images",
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
          <Reveal key={r.date}>
            <section style={{ marginBottom: "2.25rem" }}>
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
          </Reveal>
        ))}
      </div>
    </main>
  );
}
