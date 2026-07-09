import Link from "next/link";
import Reveal from "@/components/Reveal";
import Faq from "@/components/Faq";
import { faqs } from "@/lib/faqs";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Pricing — ListJet",
  description:
    "Simple monthly plans for bulk eBay listing generation. Starter $5, Pro $15, Max $50 — priced by listings generated per month.",
  path: "/pricing",
});

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({
    "@type": "Question",
    name: f.q,
    acceptedAnswer: { "@type": "Answer", text: f.a },
  })),
};

export default function Pricing() {
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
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
                <p className="price-desc">Getting started with dropshipping</p>
                <ul className="price-feat">
                  <li>500 listings / month</li>
                  <li>Any eBay seller as source</li>
                  <li>Custom pricing formula</li>
                  <li>CSV export</li>
                  <li>Duplicate protection</li>
                </ul>
                <p className="price-example">≈ 16 listings/day · $0.010 per listing</p>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={100}>
              <div className="price-card featured">
                <div className="price-badge">Most popular</div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0.5rem 0 0.75rem" }}>Pro</h3>
                <div className="price-num">$15<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Running a steady eBay store</p>
                <ul className="price-feat">
                  <li>2,000 listings / month</li>
                  <li>Everything in Starter</li>
                  <li>eBay Motors + general</li>
                  <li>Faster generation during peak hours</li>
                </ul>
                <p className="price-example">≈ 66 listings/day · $0.0075 per listing</p>
                <Link href="/signup" className="btn btn-primary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={200}>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Max</h3>
                <div className="price-num">$50<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Your full-time business</p>
                <ul className="price-feat">
                  <li>10,000 listings / month</li>
                  <li>Everything in Pro</li>
                  <li>Highest monthly ceiling</li>
                  <li>Built for daily bulk runs</li>
                </ul>
                <p className="price-example">≈ 333 listings/day · $0.005 per listing</p>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>
          </div>

          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "2rem" }}>
            All plans billed monthly. Cancel any time from your dashboard.
            Charged in error? <Link href="/refund-policy" style={{ color: "var(--accent)" }}>14-day refund window</Link>.
          </p>
        </div>
      </section>

      <section className="section section-gray">
        <div className="container-narrow">
          <Reveal>
            <h2 className="h2" style={{ textAlign: "center", marginBottom: "2rem" }}>
              Questions, answered.
            </h2>
          </Reveal>
          <Reveal delay={80}>
            <Faq items={faqs} />
          </Reveal>
        </div>
      </section>
    </main>
  );
}
