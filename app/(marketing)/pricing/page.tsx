import Link from "next/link";
import Reveal from "@/components/Reveal";

export const metadata = {
  title: "Pricing — ListJet",
  description: "Simple, usage-based pricing for bulk eBay listing.",
};

const faqs = [
  {
    q: "How is a plan measured?",
    a: "By listings generated per month — every row in a CSV you export counts once, whether it's 5 items or 500 in a single run.",
  },
  {
    q: "What happens if I go over my limit?",
    a: "Generation stops once you hit your plan's monthly limit. Upgrade any time and the new limit applies immediately.",
  },
  {
    q: "Do I need my own eBay API keys?",
    a: "No. ListJet runs on its own eBay connection, so there's nothing to configure on your end — just sign up and start generating.",
  },
  {
    q: "Which suppliers does it work with?",
    a: "Any seller on eBay. Point ListJet at their username and it sources items via eBay's official Browse API — no scraping, no gray areas.",
  },
  {
    q: "Does it list items automatically on my account?",
    a: "No — it generates a bulk-upload CSV that you review and upload through eBay Seller Hub yourself. You stay in full control of what goes live.",
  },
  {
    q: "Can I change plans later?",
    a: "Yes, upgrade or downgrade any time from your dashboard. Changes take effect on your next billing cycle.",
  },
];

export default function Pricing() {
  return (
    <main>
      <section className="glow-bg section" style={{ paddingBottom: "3rem" }}>
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
              Pricing
            </div>
            <h1 className="h1" style={{ fontSize: "clamp(2.2rem, 5vw, 3.2rem)", marginBottom: "0.75rem" }}>
              Simple pricing.
            </h1>
            <p className="sub" style={{ marginBottom: "3.5rem" }}>
              Pick a plan based on how many listings you generate each month.
            </p>
          </Reveal>

          <div className="grid-3" style={{ maxWidth: 920, margin: "0 auto" }}>
            <Reveal>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Starter</h3>
                <div className="price-num">$5<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">For testing the waters</p>
                <ul className="price-feat">
                  <li>500 listings / month</li>
                  <li>Any supplier</li>
                  <li>Custom pricing formula</li>
                  <li>CSV export</li>
                  <li>Duplicate protection</li>
                </ul>
                <p className="price-example">≈ 16 listings/day at full volume</p>
                <Link href="/auth" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="price-card featured">
                <div className="price-badge">Most popular</div>
                <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: "0.5rem 0 0.75rem" }}>Pro</h3>
                <div className="price-num">$15<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">For sellers who move volume</p>
                <ul className="price-feat">
                  <li>2,000 listings / month</li>
                  <li>Everything in Starter</li>
                  <li>eBay Motors + general</li>
                  <li>Priority queue on generation</li>
                </ul>
                <p className="price-example">≈ 66 listings/day at full volume</p>
                <Link href="/auth" className="btn btn-primary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={200}>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Max</h3>
                <div className="price-num">$50<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">For high-volume resellers</p>
                <ul className="price-feat">
                  <li>10,000 listings / month</li>
                  <li>Everything in Pro</li>
                  <li>Highest monthly ceiling</li>
                </ul>
                <p className="price-example">≈ 333 listings/day at full volume</p>
                <Link href="/auth" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>
          </div>

          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "2rem" }}>
            All plans are billed monthly. Cancel any time from your dashboard.
          </p>
        </div>
      </section>

      <section className="section section-gray">
        <div className="container-narrow">
          <Reveal>
            <h2 className="h2" style={{ textAlign: "center", marginBottom: "2.5rem" }}>
              Questions, answered.
            </h2>
          </Reveal>
          {faqs.map((f, i) => (
            <Reveal key={f.q} delay={i * 40}>
              <div className="card card-bordered" style={{ marginBottom: "1rem", padding: "1.5rem 1.75rem" }}>
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.4rem" }}>{f.q}</h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.6 }}>{f.a}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
    </main>
  );
}
