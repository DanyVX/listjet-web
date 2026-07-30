"use client";

import { useState } from "react";
import AppShell from "@/components/AppShell";

/**
 * /styleguide — every token and component state on one page.
 *
 * Exists so a visual change can be reviewed in one place, in both themes,
 * instead of hunting for a screen that happens to use the thing you just
 * edited. Toggle the app theme (sidebar) to check both grounds — every
 * swatch below reads from the same custom properties the real UI uses, so
 * anything that looks wrong here is wrong everywhere.
 */

const NEUTRALS = [
  ["--lj-bg", "page ground"],
  ["--lj-surface", "raised card"],
  ["--lj-inset", "sunken well"],
  ["--lj-border-subtle", "hairline"],
  ["--lj-border", "default border"],
  ["--lj-border-strong", "emphasis border"],
];

const TEXT = [
  ["--lj-ink", "primary"],
  ["--lj-text", "body"],
  ["--lj-muted", "secondary"],
  ["--lj-faint", "tertiary / meta"],
];

const ACCENT = [
  ["--lj-gold", "accent base"],
  ["--lj-gold-strong", "accent strong"],
  ["--lj-gold-text", "accent as text"],
  ["--lj-gold-line", "accent border"],
  ["--lj-gold-soft", "accent tint"],
  ["--lj-primary", "primary action"],
];

const STATUS = [
  ["--lj-ok", "success"],
  ["--lj-warn", "warning"],
  ["--lj-err", "error"],
  ["--lj-info", "info"],
];

function Swatch({ token, label }: { token: string; label: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "var(--lj-s3)", minWidth: 0 }}>
      <span
        style={{
          width: 34,
          height: 34,
          borderRadius: "var(--lj-r-sm)",
          background: `var(${token})`,
          border: "1px solid var(--lj-border)",
          flex: "0 0 auto",
        }}
      />
      <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
        <code className="lj-mono" style={{ fontSize: "var(--lj-fs-xs)", color: "var(--lj-ink)" }}>{token}</code>
        <span className="lj-caption">{label}</span>
      </span>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="lj-card" style={{ marginBottom: "var(--lj-s5)" }}>
      <div className="lj-card-head">
        <h2 className="lj-h2">{title}</h2>
      </div>
      <div className="lj-card-section">{children}</div>
    </div>
  );
}

const grid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
  gap: "var(--lj-s4)",
} as const;

export default function StyleguidePage() {
  const [seg, setSeg] = useState("all");
  const [tab, setTab] = useState(1);

  return (
    <AppShell title="Styleguide">
      <p className="lj-page-intro">
        Every token and component state, reading from the same custom properties as the real UI.
        Flip the theme in the sidebar to check both grounds.
      </p>

      <Section title="Neutrals">
        <div style={grid}>
          {NEUTRALS.map(([t, l]) => <Swatch key={t} token={t} label={l} />)}
        </div>
      </Section>

      <Section title="Text">
        <div style={grid}>
          {TEXT.map(([t, l]) => (
            <div key={t} style={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <span style={{ color: `var(${t})`, fontWeight: "var(--lj-fw-medium)" }}>
                The quick brown fox — 0123456789
              </span>
              <code className="lj-mono" style={{ fontSize: "var(--lj-fs-xs)", color: "var(--lj-faint)" }}>{t}</code>
              <span className="lj-caption">{l}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Accent">
        <div style={grid}>
          {ACCENT.map(([t, l]) => <Swatch key={t} token={t} label={l} />)}
        </div>
      </Section>

      <Section title="Status">
        <div style={{ ...grid, marginBottom: "var(--lj-s4)" }}>
          {STATUS.map(([t, l]) => <Swatch key={t} token={t} label={l} />)}
        </div>
        <div style={{ display: "flex", gap: "var(--lj-s2)", flexWrap: "wrap" }}>
          <span className="lj-badge lj-badge-ok">Success</span>
          <span className="lj-badge lj-badge-warn">Warning</span>
          <span className="lj-badge lj-badge-err">Error</span>
          <span className="lj-badge lj-badge-info">Info</span>
          <span className="lj-badge lj-badge-neutral">Neutral</span>
          <span className="lj-badge lj-badge-gold">Accent</span>
          <span className="lj-badge lj-badge-gold plain">Plain</span>
        </div>
      </Section>

      <Section title="Buttons">
        <div style={{ display: "flex", gap: "var(--lj-s2)", flexWrap: "wrap", alignItems: "center", marginBottom: "var(--lj-s4)" }}>
          <button className="lj-btn lj-btn-primary">Primary</button>
          <button className="lj-btn lj-btn-outline">Outline</button>
          <button className="lj-btn lj-btn-ghost">Ghost</button>
          <button className="lj-btn lj-btn-danger">Danger</button>
          <button className="lj-btn lj-btn-primary" disabled>Disabled</button>
        </div>
        <div style={{ display: "flex", gap: "var(--lj-s2)", flexWrap: "wrap", alignItems: "center" }}>
          <button className="lj-btn lj-btn-primary lj-btn-lg">Large</button>
          <button className="lj-btn lj-btn-outline">Default</button>
          <button className="lj-btn lj-btn-outline lj-btn-sm">Small</button>
        </div>
        <p className="lj-caption" style={{ marginTop: "var(--lj-s3)" }}>
          Tab through these to check the focus ring — filled buttons use the inverse ring.
        </p>
      </Section>

      <Section title="Typography">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s3)" }}>
          <h1 className="lj-h1">Heading 1 — page title</h1>
          <h2 className="lj-h2">Heading 2 — section title</h2>
          <p style={{ color: "var(--lj-text)", lineHeight: "var(--lj-lh-normal)", maxWidth: "62ch" }}>
            Body copy at the 13px base. Dense enough for a data tool, and deliberately not used
            for long-form marketing prose — that lives on the marketing surface at a larger size.
          </p>
          <p className="lj-caption">Caption — secondary explanatory text.</p>
          <code className="lj-mono">LJ-352550912358 · $203.60 · 0123456789</code>
          <p className="lj-caption">
            Mono carries tabular figures, so digits stay aligned in table columns.
          </p>
        </div>
      </Section>

      <Section title="Form controls">
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "var(--lj-s4)" }}>
          <div className="lj-field">
            <label className="lj-field-label" htmlFor="sg-input">Text input</label>
            <input id="sg-input" className="lj-input" defaultValue="carpartswholesale" />
          </div>
          <div className="lj-field">
            <label className="lj-field-label" htmlFor="sg-select">Select</label>
            <span className="lj-select-wrap">
              <select id="sg-select" className="lj-select" defaultValue="a">
                <option value="a">eBay US (general)</option>
                <option value="b">eBay UK</option>
              </select>
            </span>
          </div>
          <div className="lj-field">
            <label className="lj-field-label" htmlFor="sg-disabled">Disabled</label>
            <input id="sg-disabled" className="lj-input" defaultValue="Locked" disabled />
          </div>
        </div>
      </Section>

      <Section title="Segmented control">
        <div className="lj-seg" role="tablist" aria-label="Example filter">
          {[["all", "All", 50], ["active", "Active", 50], ["sold", "Sold", 0], ["ended", "Ended", 0]].map(([id, label, n]) => (
            <button
              key={String(id)}
              type="button"
              role="tab"
              aria-selected={seg === id}
              className={`lj-seg-btn ${seg === id ? "active" : ""}`}
              onClick={() => setSeg(String(id))}
            >
              {label} <span className="lj-seg-count">{n}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Tabs / step indicators">
        <div className="lj-tabs" role="tablist" aria-label="Example steps">
          {["Source", "Shipping & returns", "Pricing", "Description"].map((label, i) => (
            <button
              key={label}
              type="button"
              role="tab"
              aria-selected={tab === i}
              className={`lj-tab ${tab === i ? "active" : ""} ${i < tab ? "done" : ""}`}
              onClick={() => setTab(i)}
            >
              <span className="lj-tab-no">{i < tab ? "✓" : i + 1}</span>
              {label}
            </button>
          ))}
        </div>
        <p className="lj-caption" style={{ marginTop: "var(--lj-s3)" }}>
          Click through — completed steps fill in, the current step reads as an outlined ring.
        </p>
      </Section>

      <Section title="Table">
        <div className="lj-table-wrap">
          <div className="lj-table-scroll">
            <table className="lj-table">
              <thead>
                <tr>
                  <th>Listing</th>
                  <th className="num">Price</th>
                  <th className="num">Qty</th>
                  <th>Source</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {[
                  ["Front Bumper Cover Compatible with 2003 Toyota Co…", "203.60", "LJ-352550912358", false],
                  ["Front Bumper Cover Compatible with 2011-2014 Chev…", "205.14", "LJ-350977270282", true],
                  ["Front Bumper Cover Compatible with 2014-2015 Jee…", "201.92", "LJ-351298647778", false],
                ].map(([title, price, sku, selected], i) => (
                  <tr key={String(sku)} className={selected ? "is-selected" : ""}>
                    <td>
                      <span className="lj-cell-main">{title}</span>
                      <br />
                      <span className="lj-cell-sub lj-mono">{sku}</span>
                    </td>
                    <td className="num lj-mono">${price}</td>
                    <td className="num lj-mono">1</td>
                    <td><span className="lj-badge lj-badge-neutral plain">ListJet</span></td>
                    <td>
                      <span className={`lj-badge ${i === 0 ? "lj-badge-ok" : i === 1 ? "lj-badge-warn" : "lj-badge-neutral"}`}>
                        {i === 0 ? "OK" : i === 1 ? "Price up" : "Not checked"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        <p className="lj-caption" style={{ marginTop: "var(--lj-s3)" }}>
          Hover a row — hover previews the selected tint rather than a neutral grey. Row 2 shows the selected state.
        </p>
      </Section>

      <Section title="Links">
        <div style={{ display: "flex", flexDirection: "column", gap: "var(--lj-s2)" }}>
          <span>Body text with an <a className="lj-link" href="#top">inline accent link</a> inside it.</span>
          <span><button type="button" className="lj-link-quiet">Quiet link (hover me)</button></span>
        </div>
      </Section>
    </AppShell>
  );
}
