import Link from "next/link";
import Reveal from "@/components/Reveal";
import Magnetic from "@/components/Magnetic";
import TiltCard from "@/components/TiltCard";
import ProductPreview from "@/components/ProductPreview";
import ProfitCalculator from "@/components/ProfitCalculator";
import DemoVideo from "@/components/DemoVideo";
import Testimonials from "@/components/Testimonials";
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
  IconCheck,
} from "@/components/Icons";

import { SITE_URL } from "@/lib/site";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "ListJet",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web",
  description:
    "Bulk eBay listing generation for eBay US and eBay UK. Search any eBay seller, auto-price every item with your own formula, and export upload-ready eBay CSVs in minutes.",
  url: SITE_URL,
  offers: [
    { "@type": "Offer", name: "Free", price: "0", priceCurrency: "USD" },
    { "@type": "Offer", name: "Starter", price: "19", priceCurrency: "USD" },
    { "@type": "Offer", name: "Professional", price: "49", priceCurrency: "USD" },
    { "@type": "Offer", name: "Business", price: "99", priceCurrency: "USD" },
  ],
};

const proofPoints = [
  {
    icon: <IconShield />,
    title: "Official eBay Browse API — never scraping",
    desc: "ListJet only reads public listings through eBay's own API. It never logs into, lists on, or edits your eBay account.",
  },
  {
    icon: <IconCheck />,
    title: "You review every CSV before anything goes live",
    desc: "Nothing uploads itself. You download the file, check it, and choose when to push it through eBay Seller Hub.",
  },
  {
    icon: <IconLayers />,
    title: "Duplicate protection, every run",
    desc: "Items you've already listed are skipped automatically — no accidental double-listings eating into your fees.",
  },
  {
    icon: <IconBolt />,
    title: "Built by a seller running 8,000+ live listings",
    desc: "Every workflow decision comes from actually running volume on eBay, not from guessing what sellers need.",
  },
];

const features = [
  { icon: <IconStore />, title: "Any supplier", desc: "Works with any public eBay storefront — no whitelist, no API key, no setup." },
  { icon: <IconTag />, title: "Custom pricing formula", desc: "Set your own margin, ad rate, and marketplace fees. Every listing prices itself." },
  { icon: <IconFile />, title: "Upload-ready CSV export", desc: "Formatted for eBay's bulk upload tool from the first row — no manual cleanup." },
];

export default function Home() {
  return (
    <main>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      {/* ── HERO — "what it is": copy + live product side by side ── */}
      <section className="mkt-hero glow-bg">
        <div className="mkt-hero-grid">
          <div className="mkt-hero-copy">
            <div className="eyebrow">For eBay dropshippers &amp; resellers running 100+ listings/mo</div>
            <h1 className="h1" style={{ lineHeight: 1.02 }}>
              <span className="hollow">Turn any seller&apos;s catalog</span>
              <br />
              <span className="filled">into your listings.</span>
            </h1>
            <p className="sub" style={{ margin: "1.1rem 0 0" }}>
              Point ListJet at any supplier, price every item with your own
              formula, and export an upload-ready eBay CSV in minutes.
            </p>
            <div className="mkt-hero-cta">
              <Magnetic>
                <Link href="/signup" className="btn btn-primary btn-lg btn-morph magnetic">
                  Get started<span className="arrow">→</span>
                </Link>
              </Magnetic>
              <a href="#how" className="link-accent">
                See how it works <span style={{ fontSize: "1.1rem" }}>↓</span>
              </a>
            </div>
            <p className="mkt-hero-trust">
              Start free — 25 listings/month, no card required.
              <br />
              Built by an eBay seller running 8,000+ live listings.
            </p>
          </div>

          <div className="mkt-hero-visual">
            <Reveal>
              <ProductPreview />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ── TRUST STRIP — hairline row, not a badge cluster ── */}
      <div className="mkt-trust-strip">
        <div className="mkt-trust-strip-inner">
          <span><IconCheck /> Official eBay Browse API</span>
          <span><IconCheck /> No scraping</span>
          <span><IconCheck /> Any eBay seller</span>
          <span><IconCheck /> eBay Motors &amp; general</span>
          <a href="/sample-listjet-export.csv" download className="link-accent" style={{ fontSize: "0.8rem" }}>
            Download a sample CSV →
          </a>
        </div>
      </div>

      {/* Demo + testimonials both self-hide until they have real content
          to show — see components/DemoVideo.tsx and lib/testimonials.ts. */}
      <DemoVideo />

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
                <p className="pipeline-label">Auto-price &amp; format</p>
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

          <Reveal delay={150}>
            <div className="mkt-steps" style={{ textAlign: "left", marginTop: "1rem" }}>
              <div className="mkt-step">
                <div className="chip">01</div>
                <h3 className="text-h3" style={{ marginBottom: "0.5rem" }}>Configure</h3>
                <p className="text-body">Point ListJet at any eBay seller. Set your keywords, price filters, and policies once.</p>
              </div>
              <div className="mkt-step">
                <div className="chip">02</div>
                <h3 className="text-h3" style={{ marginBottom: "0.5rem" }}>Price</h3>
                <p className="text-body">Your margin formula prices every item automatically — fees, ads, and profit target included.</p>
              </div>
              <div className="mkt-step">
                <div className="chip">03</div>
                <h3 className="text-h3" style={{ marginBottom: "0.5rem" }}>Export</h3>
                <p className="text-body">Download a CSV formatted for eBay&apos;s bulk upload tool — titles, prices, images, and categories already in place.</p>
              </div>
              <div className="mkt-step">
                <div className="chip">04</div>
                <h3 className="text-h3" style={{ marginBottom: "0.5rem" }}>Upload</h3>
                <p className="text-body">Drop the file into eBay Seller Hub&apos;s upload tool. You review everything — nothing goes live without you.</p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── PROFIT CALCULATOR — try the real formula before signing up ── */}
      <section className="section">
        <div className="container-narrow">
          <Reveal>
            <div style={{ textAlign: "center" }}>
              <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
                Try it yourself
              </div>
              <h2 className="h2" style={{ marginBottom: "0.5rem" }}>
                What would you actually keep?
              </h2>
              <p className="sub" style={{ maxWidth: 480, margin: "0 auto 2.5rem" }}>
                Plug in a real supplier price — this is the exact formula
                ListJet runs on every item. No signup required.
              </p>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <ProfitCalculator />
          </Reveal>
        </div>
      </section>

      {/* ── PROOF — "why trust it": a stat + divided reason list,
          deliberately not a grid of identical cards ── */}
      <section className="section">
        <div className="container">
          <div className="mkt-proof">
            <Reveal>
              <div className="mkt-proof-lede">
                <div className="eyebrow">Why trust it</div>
                <h2 className="h2">Nothing touches your eBay account without you.</h2>
                <div className="mkt-proof-stat">8,000+</div>
                <p className="text-body">
                  Live listings run by the seller who built ListJet — every
                  safeguard below exists because it mattered in production,
                  not because it sounded good in a pitch.
                </p>
              </div>
            </Reveal>

            <ul className="mkt-proof-list">
              {proofPoints.map((p, i) => (
                <Reveal key={p.title} delay={i * 70}>
                  <li className="mkt-proof-row">
                    <div className="mkt-proof-icon">{p.icon}</div>
                    <div>
                      <h3 className="text-h3">{p.title}</h3>
                      <p className="text-body">{p.desc}</p>
                    </div>
                  </li>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── COMPARISON ────────────────────────────────── */}
      <section className="section section-gray">
        <div className="container-narrow">
          <Reveal>
            <div style={{ textAlign: "center" }}>
              <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
                The math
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

      {/* ── FEATURE HIGHLIGHTS (kept small — the proof section above
          already carries the "trust" argument) ── */}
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
            {features.map((f, i) => (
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

      {/* ── PRICING PREVIEW — "what it costs": one scannable strip,
          deliberately distinct from the /pricing page's card grid ── */}
      <section className="section section-gray">
        <div className="container" style={{ textAlign: "center" }}>
          <Reveal>
            <div className="eyebrow" style={{ justifyContent: "center", display: "flex" }}>
              What it costs
            </div>
            <h2 className="h2" style={{ marginBottom: "0.5rem" }}>
              Simple pricing.
            </h2>
            <p className="sub" style={{ fontSize: "1.1rem", marginBottom: "2.5rem" }}>
              Start free — no card required. Upgrade when you need more volume.
            </p>
          </Reveal>

          <Reveal delay={100}>
            <div className="mkt-pricing-strip">
              <div className="mkt-pricing-row">
                <div className="mkt-pricing-row-plan">
                  <strong>Free</strong>
                  <span>25 listings / month, no card required</span>
                </div>
                <div className="mkt-pricing-row-price">$0<small>/mo</small></div>
                <Link href="/signup" className="btn btn-secondary btn-sm">Start free</Link>
              </div>
              <div className="mkt-pricing-row">
                <div className="mkt-pricing-row-plan">
                  <strong>Starter</strong>
                  <span>600 listings / month · duplicate protection</span>
                </div>
                <div className="mkt-pricing-row-price">$19<small>/mo</small></div>
                <Link href="/signup" className="btn btn-secondary btn-sm">Get started</Link>
              </div>
              <div className="mkt-pricing-row featured">
                <div className="mkt-pricing-row-plan">
                  <strong>Professional</strong>
                  <span className="text-caption" style={{ color: "var(--navy)" }}>Most popular</span>
                  <span>1,600 listings / month · priority generation</span>
                </div>
                <div className="mkt-pricing-row-price">$49<small>/mo</small></div>
                <Link href="/signup" className="btn btn-primary btn-sm">Get started</Link>
              </div>
            </div>
          </Reveal>
          <p style={{ marginTop: "1.5rem" }}>
            <Link href="/pricing" className="link-accent">
              See all plans, including Business and Enterprise →
            </Link>
          </p>
        </div>
      </section>

      <Testimonials />

      {/* ── FAQ ───────────────────────────────────────── */}
      <section className="section">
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
