"use client";

import { useState } from "react";
import Link from "next/link";
import Reveal from "@/components/Reveal";
import { PLAN_INFO, annualPerMonth, annualTotal, ANNUAL_MONTHS_CHARGED } from "@/lib/plans";
import { ANNUAL_AVAILABLE } from "@/lib/paddle";

/*
 * The four self-serve tiers, with an optional annual/monthly toggle.
 *
 * A client component because of the toggle — the tier content itself is
 * static. Prices and limits come from lib/plans.ts rather than being
 * retyped here, which is the whole reason this replaced the hand-written
 * JSX: the limits were duplicated in four places and had already drifted
 * once (Free was documented at 25/month in one place while the daily cap
 * said something else).
 *
 * The toggle only renders when all three annual Paddle prices are
 * configured. Showing an annual price a customer can't actually buy is
 * worse than not offering one.
 */

type Tier = {
  id: "none" | "starter" | "professional" | "business";
  desc: string;
  features: string[];
  example: string;
  featured?: boolean;
  cta: string;
};

const TIERS: Tier[] = [
  {
    id: "none",
    desc: "Try ListJet, no card required",
    features: [
      "25 listings / month, up to 10 / day",
      "Any eBay seller as source",
      "Custom pricing formula",
      "CSV export",
    ],
    example: "Free forever — upgrade any time",
    cta: "Start free",
  },
  {
    id: "starter",
    desc: "Getting started with dropshipping",
    features: [
      "600 listings / month (no separate daily cap)",
      "Everything in Free",
      "Duplicate protection",
      "eBay Motors + general",
    ],
    example: "2× the volume of comparable tools, for less",
    cta: "Get started",
  },
  {
    id: "professional",
    desc: "Running a steady eBay store",
    features: [
      "1,600 listings / month (no separate daily cap)",
      "Everything in Starter",
      "Faster generation during peak hours",
    ],
    example: "≈ 3¢ per listing — under half the market rate",
    featured: true,
    cta: "Get started",
  },
  {
    id: "business",
    desc: "Your full-time operation",
    features: [
      "3,000 listings / month (no separate daily cap)",
      "Everything in Professional",
      "Built for large single-day runs",
    ],
    example: "≈ 3¢ per listing at full-time scale",
    cta: "Get started",
  },
];

export default function PricingTiers() {
  const [annual, setAnnual] = useState(false);

  return (
    <>
      {ANNUAL_AVAILABLE && (
        <div className="billing-toggle" role="group" aria-label="Billing period">
          <button
            type="button"
            className={`billing-toggle-btn ${annual ? "" : "active"}`}
            onClick={() => setAnnual(false)}
            aria-pressed={!annual}
          >
            Monthly
          </button>
          <button
            type="button"
            className={`billing-toggle-btn ${annual ? "active" : ""}`}
            onClick={() => setAnnual(true)}
            aria-pressed={annual}
          >
            Annual
            <span className="billing-toggle-save">
              {12 - ANNUAL_MONTHS_CHARGED} months free
            </span>
          </button>
        </div>
      )}

      <div className="grid-4-plans">
        {TIERS.map((t, i) => {
          const info = PLAN_INFO[t.id];
          const free = info.price === 0;
          // Free never changes with the billing period, so showing it an
          // "annual" price would be noise at best and confusing at worst.
          const showAnnual = annual && !free;
          const monthly = showAnnual ? annualPerMonth(info.price) : info.price;

          return (
            <Reveal key={t.id} delay={i * 80}>
              <div className={`price-card ${t.featured ? "featured" : ""}`}>
                {t.featured && <div className="price-badge">Most popular</div>}
                <h3
                  style={{
                    fontSize: "1rem",
                    fontWeight: t.featured ? 700 : 600,
                    margin: t.featured ? "0.5rem 0 0.75rem" : "0 0 0.75rem",
                  }}
                >
                  {info.name}
                </h3>
                <div className="price-num">
                  ${monthly}
                  <span style={{ fontSize: "1rem", color: "var(--text-secondary)", fontWeight: 400 }}>
                    /mo
                  </span>
                </div>
                {showAnnual ? (
                  <p className="price-desc">
                    ${annualTotal(info.price)} billed yearly · {t.desc}
                  </p>
                ) : (
                  <p className="price-desc">{t.desc}</p>
                )}
                <ul className="price-feat">
                  {t.features.map((f) => (
                    <li key={f}>{f}</li>
                  ))}
                </ul>
                <p className="price-example">{t.example}</p>
                <Link
                  href="/signup"
                  className={`btn ${t.featured ? "btn-primary" : "btn-secondary"} btn-lg`}
                  style={{ width: "100%", textAlign: "center" }}
                >
                  {t.cta}
                </Link>
              </div>
            </Reveal>
          );
        })}
      </div>
    </>
  );
}
