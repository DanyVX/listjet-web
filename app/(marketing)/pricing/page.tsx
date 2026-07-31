import Link from "next/link";
import Reveal from "@/components/Reveal";
import Faq from "@/components/Faq";
import { faqs } from "@/lib/faqs";
import { ENTERPRISE } from "@/lib/plans";
import PricingTiers from "@/components/PricingTiers";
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

          <PricingTiers />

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
                  href={ENTERPRISE.contact}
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
