import Link from "next/link";
import Reveal from "@/components/Reveal";
import Magnetic from "@/components/Magnetic";
import TiltCard from "@/components/TiltCard";
import ProductPreview from "@/components/ProductPreview";
import Faq from "@/components/Faq";
import { faqs } from "@/lib/faqs";
import {
  IconStore,
  IconTag,
  IconLayers,
  IconShield,
  IconFile,
  IconBolt,
  IconSearch,
  IconWand,
  IconUpload,
} from "@/components/Icons";

import { SITE_URL } from "@/lib/site";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "ListJet",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Bulk eBay listing generation. Search any eBay seller, auto-price every item with your own formula, and export upload-ready eBay CSVs in minutes.",
  url: SITE_URL,
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Starter", price: "19", priceCurrency: "USD" },
    { "@type": "Offer", name: "Professional", price: "49", priceCurrency: "USD" },
    { "@type": "Offer", name: "Business", price: "99", priceCurrency: "USD" },
  ],
};

export default function Home() {
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {/* ── HERO ─────────────────────────────────────── */}
      <section className="glow-bg" style={{ padding: "6.5rem 2rem 3rem", textAlign: "center" }}>
        <div className="container-narrow">
          <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
            For eBay dropshippers &amp; resellers running 100+ listings/mo
          </div>
          <h1 className="h1" style={{ lineHeight: 1.02 }}>
            <span className="hollow">Turn any seller&apos;s catalog</span>
            <br />
            <span className="filled">into your listings.</span>
          </h1>
          <p className="sub" style={{ margin: "1.1rem 0 2rem" }}>
            Point ListJet at any supplier, price every item with your own
            formula, and export an upload-ready eBay CSV in minutes.
          </p>
          <div
            style={{
              display: "flex",
              gap: "1.75rem",
              justifyContent: "center",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            <Magnetic>
              <Link href="/signup" className="btn btn-primary btn-lg btn-morph magnetic">
                Get started<span className="arrow">→</span>
              </Link>
            </Magnetic>
            <a href="#how" className="link-accent">
              See how it works <span style={{ fontSize: "1.1rem" }}>↓</span>
            </a>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.88rem", marginTop: "1.5rem" }}>
            Start free — 100 listings/month, no card required.
            <br />
            Built by an eBay seller running 8,000+ live listings.
          </p>
        </div>
      </section>

      {/* ── INTERACTIVE PRODUCT PREVIEW (real screens) ── */}
      <section style={{ padding: "0 2rem 4rem" }}>
        <Reveal>
          <div style={{ maxWidth: 900, margin: "0 auto" }}>
            <ProductPreview />
          </div>
        </Reveal>

        <Reveal delay={100}>
          <div className="badge-row" style={{ marginTop: "1.75rem" }}>
            <span className="badge">Official eBay Browse API</span>
            <span className="badge">No scraping</span>
            <span className="badge">Any eBay seller</span>
            <span className="badge">eBay Motors & general</span>
          </div>
          <p style={{ textAlign: "center", marginTop: "1.25rem" }}>
            <a href="/sample-listjet-export.csv" download className="link-accent">
              Download a sample CSV export →
            </a>
          </p>
        </Reveal>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────── */}
      <section id="how" className="section section-gray">
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
              How it works
            </div>
            <h2 className="h2" style={{ marginBottom: "1rem" }}>
              Four steps. Every time.
            </h2>
            <p className="sub" style={{ maxWidth: 520, margin: "0 auto 2.5rem" }}>
              The same repeatable pipeline, whether you&apos;re listing 10
              items or 1,000.
            </p>
          </Reveal>

          <Reveal delay={100}>
            <div className="pipeline">
              <div className="pipeline-node">
                <div className="pipeline-icon"><IconSearch /></div>
                <p className="pipeline-label">Search supplier</p>
              </div>
              <div className="pipeline-line" />
              <div className="pipeline-node">
                <div className="pipeline-icon"><IconWand /></div>
                <p className="pipeline-label">Auto-price & format</p>
              </div>
              <div className="pipeline-line" />
              <div className="pipeline-node">
                <div className="pipeline-icon"><IconFile /></div>
                <p className="pipeline-label">Build CSV</p>
              </div>
              <div className="pipeline-line" />
              <div className="pipeline-node">
                <div className="pipeline-icon"><IconUpload /></div>
                <p className="pipeline-label">Upload to eBay</p>
              </div>
            </div>
          </Reveal>

          <div className="grid-steps" style={{ textAlign: "left", marginTop: "1rem" }}>
            <Reveal>
              <div className="card card-bordered">
                <div className="chip">01</div>
                <h3 style={{ fontSize: "1.15rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                  Configure
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                  Point ListJet at any eBay seller. Set your keywords, price
                  filters, and policies once.
                </p>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="card card-bordered">
                <div className="chip">02</div>
                <h3 style={{ fontSize: "1.15rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                  Price
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                  Your margin formula prices every item automatically — fees,
                  ads, and profit target included.
                </p>
              </div>
            </Reveal>
            <Reveal delay={200}>
              <div className="card card-bordered">
                <div className="chip">03</div>
                <h3 style={{ fontSize: "1.15rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                  Export
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                  Download a CSV formatted for eBay&apos;s bulk upload tool —
                  titles, prices, images, and categories already in place.
                </p>
              </div>
            </Reveal>
            <Reveal delay={300}>
              <div className="card card-bordered">
                <div className="chip">04</div>
                <h3 style={{ fontSize: "1.15rem", fontWeight: 600, marginBottom: "0.5rem" }}>
                  Upload
                </h3>
                <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", lineHeight: 1.5 }}>
                  Drop the file into eBay Seller Hub&apos;s upload tool.
                  You review everything — nothing goes live without you.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── FEATURE GRID ──────────────────────────────── */}
      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
              Built for volume sellers
            </div>
            <h2 className="h2" style={{ marginBottom: "2.5rem" }}>
              Built for the listing grind.
            </h2>
          </Reveal>

          <div className="grid-features" style={{ textAlign: "left" }}>
            {[
              { icon: <IconStore />, title: "Any supplier", desc: "Works with any public eBay storefront — no whitelist, no API key, no setup." },
              { icon: <IconTag />, title: "Custom pricing formula", desc: "Set your own margin, ad rate, and marketplace fees. Every listing prices itself." },
              { icon: <IconLayers />, title: "eBay Motors & general", desc: "Auto parts fitment or general merchandise — ListJet formats categories correctly." },
              { icon: <IconShield />, title: "Duplicate protection", desc: "Already-listed items are automatically skipped so you never upload the same part twice." },
              { icon: <IconFile />, title: "Upload-ready CSV export", desc: "Formatted for eBay's bulk upload tool from the first row — no manual cleanup." },
              { icon: <IconBolt />, title: "Built for bulk runs", desc: "Generate hundreds of listings in one pass instead of one tab at a time." },
            ].map((f, i) => (
              <Reveal key={f.title} delay={i * 60}>
                <TiltCard className="feature-card">
                  <div className="feature-icon">{f.icon}</div>
                  <h3>{f.title}</h3>
                  <p>{f.desc}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── COMPARISON ────────────────────────────────── */}
      <section className="section section-gray">
        <div className="container-narrow">
          <Reveal>
            <div style={{ textAlign: "center" }}>
              <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
                Why bother
              </div>
              <h2 className="h2" style={{ marginBottom: "2.5rem" }}>
                Manual listing vs. ListJet.
              </h2>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="compare">
              <div className="compare-row head">
                <div className="compare-cell">A batch of listings</div>
                <div className="compare-cell">By hand</div>
                <div className="compare-cell">ListJet</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Time to list</div>
                <div className="compare-cell no">3 min/item × 500 items ≈ 25 hours</div>
                <div className="compare-cell yes">One run — minutes</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Pricing consistency</div>
                <div className="compare-cell no">Manual, error-prone</div>
                <div className="compare-cell yes">Same formula, every item</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Duplicate items</div>
                <div className="compare-cell no">Easy to miss</div>
                <div className="compare-cell yes">Skipped automatically</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Title formatting</div>
                <div className="compare-cell no">Inconsistent</div>
                <div className="compare-cell yes">Templated per category</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Item images</div>
                <div className="compare-cell no">Copy one by one</div>
                <div className="compare-cell yes">Pulled from the source listing</div>
              </div>
              <div className="compare-row">
                <div className="compare-cell">Category mapping</div>
                <div className="compare-cell no">Pick per item</div>
                <div className="compare-cell yes">Set once per run</div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── PRICING PREVIEW ──────────────────────────── */}
      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <h2 className="h2" style={{ marginBottom: "0.5rem" }}>
              Simple pricing.
            </h2>
            <p className="sub" style={{ fontSize: "1.1rem", marginBottom: "3rem" }}>
              Start free — no card required. Upgrade when you need more volume.
            </p>
          </Reveal>
          <div className="grid-3" style={{ maxWidth: 900, margin: "0 auto" }}>
            <Reveal>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Free</h3>
                <div className="price-num">$0<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">100 listings / month</p>
                <ul className="price-feat">
                  <li>Any eBay seller as source</li>
                  <li>Custom pricing formula</li>
                  <li>CSV export</li>
                </ul>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Start free
                </Link>
              </div>
            </Reveal>
            <Reveal delay={100}>
              <div className="price-card">
                <h3 style={{ fontSize: "1rem", fontWeight: 600, marginBottom: "0.75rem" }}>Starter</h3>
                <div className="price-num">$19<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">10,000 listings / month</p>
                <ul className="price-feat">
                  <li>Everything in Free</li>
                  <li>500 listings / day</li>
                  <li>Duplicate protection</li>
                </ul>
                <Link href="/signup" className="btn btn-secondary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>
            <Reveal delay={200}>
              <div className="price-card featured">
                <div className="price-badge">Most popular</div>
                <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: "0.5rem 0 0.75rem" }}>Professional</h3>
                <div className="price-num">$49<span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span></div>
                <p className="price-desc">50,000 listings / month</p>
                <ul className="price-feat">
                  <li>Everything in Starter</li>
                  <li>2,000 listings / day</li>
                  <li>Faster generation during peak hours</li>
                </ul>
                <Link href="/signup" className="btn btn-primary btn-lg" style={{ width: "100%", textAlign: "center" }}>
                  Get started
                </Link>
              </div>
            </Reveal>
          </div>
          <p style={{ marginTop: "1.5rem" }}>
            <Link href="/pricing" className="link-accent">
              See all plans, including Business and Enterprise →
            </Link>
          </p>
        </div>
      </section>

      {/* ── FAQ ───────────────────────────────────────── */}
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

      {/* ── FINAL CTA ─────────────────────────────────── */}
      <section className="section">
        <div className="container-narrow">
          <Reveal>
            <div className="cta-band glow-bg">
              <h2 className="h2" style={{ marginBottom: "0.75rem" }}>
                Your first CSV takes two minutes.
              </h2>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", marginBottom: "1.75rem" }}>
                Built by an eBay seller running 8,000+ live listings — for sellers who move volume.
              </p>
              <Magnetic>
                <Link href="/signup" className="btn btn-primary btn-lg btn-morph magnetic">
                  Start free<span className="arrow">→</span>
                </Link>
              </Magnetic>
            </div>
          </Reveal>
        </div>
      </section>
    </main>
  );
}
