import Link from "next/link";
import Reveal from "@/components/Reveal";
import Faq from "@/components/Faq";
import { faqs } from "@/lib/faqs";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Pricing — ListJet",
  description:
    "Start free with 25 listings a month, no card required. Paid plans from $19/mo for bulk eBay listing generation, up to 3,000 listings a month.",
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
              Start free — no card required. Upgrade when you need more volume.
            </p>
          </Reveal>

          <div className="grid-4-plans">
            <Reveal>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Free</h3>
                <div className="price-num">$0<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Try ListJet, no card required</p>
                <ul className="price-feat">
                  <li>25 listings / month (no separate daily cap)</li>
                  <li>Any eBay seller as source</li>
                  <li>Custom pricing formula</li>
                  <li>CSV export</li>
                </ul>
                <p className="price-example">Free forever — upgrade any time</p>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Start free
                </Link>
              </div>
            </Reveal>

            <Reveal delay={80}>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Starter</h3>
                <div className="price-num">$19<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Getting started with dropshipping</p>
                <ul className="price-feat">
                  <li>600 listings / month (no separate daily cap)</li>
                  <li>Everything in Free</li>
                  <li>Duplicate protection</li>
                  <li>eBay Motors + general</li>
                </ul>
                <p className="price-example">2× the volume of comparable tools, for less</p>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={160}>
              <div className="price-card featured">
                <div className="price-badge">Most popular</div>
                <h3 style={{ fontSize: "1rem", fontWeight: 700, margin: "0.5rem 0 0.75rem" }}>Professional</h3>
                <div className="price-num">$49<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Running a steady eBay store</p>
                <ul className="price-feat">
                  <li>1,600 listings / month (no separate daily cap)</li>
                  <li>Everything in Starter</li>
                  <li>Faster generation during peak hours</li>
                </ul>
                <p className="price-example">≈ 3¢ per listing — under half the market rate</p>
                <Link href="/signup" className="btn btn-primary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>

            <Reveal delay={240}>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Business</h3>
                <div className="price-num">$99<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">Your full-time operation</p>
                <ul className="price-feat">
                  <li>3,000 listings / month (no separate daily cap)</li>
                  <li>Everything in Professional</li>
                  <li>Built for large single-day runs</li>
                </ul>
                <p className="price-example">≈ 3¢ per listing at full-time scale</p>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>
          </div>

          <Reveal delay={300}>
            <div
              className="card card-bordered"
              style={{
                marginTop: "1.5rem",
                padding: "1.5rem 2rem",
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "1rem",
                textAlign: "left",
              }}
            >
              <div>
                <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                  Enterprise — from $249/mo
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                  Custom volume limits, custom onboarding, and priority support for large operations.
                </p>
              </div>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "0.5rem" }}>
                <a
                  href="mailto:danyworks948@gmail.com?subject=ListJet%20Enterprise"
                  className="btn btn-secondary btn-lg"
                >
                  Contact us
                </a>
                <a href="https://wa.me/14195737201" style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                  or WhatsApp: +1 (419) 573-7201
                </a>
              </div>
            </div>
          </Reveal>

          <Reveal delay={340}>
            <div
              className="card card-bordered"
              style={{
                marginTop: "1.5rem",
                padding: "1.5rem 2rem",
                textAlign: "left",
              }}
            >
              <h3 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: "0.25rem" }}>
                Running more than one store?
              </h3>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                Every plan includes one store. Add more any time from your dashboard —
                each additional store costs the same as your plan&apos;s base price (an
                extra store on Professional, for example, is another $49/mo), and each
                one gets its own supplier, pricing, and dedupe history, fully separate
                from your others. Available on eBay US and eBay UK.
              </p>
            </div>
          </Reveal>

          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "2rem" }}>
            Paid plans billed monthly. Cancel any time from your dashboard.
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
