export const metadata = {
  title: "Docs — ListJet",
  description: "How to generate your first bulk eBay listing CSV with ListJet.",
};

export default function Docs() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container docs-layout">
        {/* Sidebar */}
        <aside className="docs-nav">
          <p
            style={{
              fontSize: "0.7rem",
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "var(--text-secondary)",
              fontWeight: 600,
              marginBottom: "0.6rem",
            }}
          >
            Getting started
          </p>
          <a href="#signup">1. Create an account</a>
          <a href="#plan">2. Choose a plan</a>
          <a href="#generate">3. Generate listings</a>
          <a href="#pricing-formula">4. How pricing works</a>
          <a href="#export">5. Review &amp; export your CSV</a>
          <a href="#upload">6. Upload to eBay</a>
          <a href="#usage">Plans &amp; usage</a>
          <a href="#troubleshooting">Troubleshooting</a>
        </aside>

        {/* Content */}
        <article className="docs-content">
          <h1 className="h2" style={{ marginBottom: "0.75rem" }}>
            Set up ListJet
          </h1>
          <p style={{ marginBottom: "2rem" }}>
            No installs, no API keys, nothing to configure on your machine.
            ListJet runs entirely in your browser — create an account and
            you can generate your first CSV in a couple of minutes.
          </p>

          <h2 id="signup">1. Create an account</h2>
          <p>
            Go to <a href="/auth">listjet.app/auth</a> and sign up with your
            email. That&apos;s it — there&apos;s nothing else to set up before
            you can look around your dashboard.
          </p>

          <h2 id="plan">2. Choose a plan</h2>
          <p>
            From your dashboard, open <a href="/billing">Billing &amp; Usage</a>{" "}
            and pick Starter, Pro, or Max based on how many listings you
            expect to generate per month. Your plan determines your monthly
            listing limit — nothing else changes between plans.
          </p>

          <h2 id="generate">3. Generate listings</h2>
          <p>
            Open <strong>Generate listings</strong> from your sidebar. You&apos;ll
            fill in:
          </p>
          <ul>
            <li>
              <strong>eBay seller username</strong> — the supplier
              you&apos;re sourcing from (their eBay handle, not their store
              display name)
            </li>
            <li><strong>Marketplace site</strong> — which eBay marketplace to search</li>
            <li><strong>Keyword</strong> — what you&apos;re looking for in their listings</li>
            <li><strong>Min $ / Max $</strong> — optional price range filter</li>
            <li><strong>Condition</strong> — new, used, etc.</li>
            <li><strong>Max items</strong> — how many results to pull in this run</li>
            <li><strong>Location / ZIP</strong> — the ship-from location shown on your listings</li>
            <li><strong>Quantity per listing</strong> — how many units you&apos;re listing per item</li>
          </ul>
          <p>
            Click generate, and ListJet searches that supplier through
            eBay&apos;s official Browse API — no scraping, no browser
            automation.
          </p>

          <h2 id="pricing-formula">4. How pricing works</h2>
          <p>
            Every listing is priced automatically using the formula fields
            in the generator:
          </p>
          <div className="codeblock">{`your price = (source price × Source buffer + Offset)
             ÷ (1 − Marketplace fee − Ad rate − Other deduction − Target profit)`}</div>
          <p>
            <strong>Source buffer</strong> pads the source price slightly to
            absorb small price changes. <strong>Offset</strong> adds a flat
            dollar amount. The four percentages on the bottom —{" "}
            <strong>Marketplace fee</strong>, <strong>Ad rate</strong>,{" "}
            <strong>Other deduction</strong>, and <strong>Target profit</strong> —
            work backward from your desired margin so the listed price
            already accounts for what eBay and ads will take.
          </p>
          <p>
            Example: a $10 source item with a 1.10× buffer, no offset, 13.25%
            marketplace fee, and a 15% target profit (no ads) lists at
            (10 × 1.10) / (1 − 0.1325 − 0.15) ≈ <strong>$15.33</strong>.
          </p>

          <h2 id="export">5. Review &amp; export your CSV</h2>
          <p>
            Once a run finishes, you&apos;ll see the listings it built —
            titles, prices, and total list value. Nothing is uploaded to
            eBay automatically. Download the CSV, and it&apos;s already
            formatted for eBay&apos;s bulk upload tool.
          </p>

          <h2 id="upload">6. Upload to eBay</h2>
          <ol>
            <li>Go to <code>ebay.com/sh/reports/uploads</code> in Seller Hub</li>
            <li><strong>Upload a file</strong> → choose the CSV you just downloaded</li>
            <li>Wait for eBay to process it, then review the result file eBay gives you</li>
          </ol>
          <p>
            You&apos;re always the one reviewing and uploading — ListJet
            builds the file, it never touches your eBay account directly.
          </p>

          <h2 id="usage">Plans &amp; usage</h2>
          <p>
            Your <a href="/billing">Billing &amp; Usage</a> page shows how
            many listings you&apos;ve generated this month against your
            plan&apos;s limit, and when it resets. You can change plans there
            any time — the new limit applies right away.
          </p>

          <h2 id="troubleshooting">Troubleshooting</h2>
          <h3>&quot;You don&apos;t have an active plan yet&quot;</h3>
          <p>
            Choose a plan from <a href="/billing">Billing &amp; Usage</a> —
            generating listings needs an active plan.
          </p>
          <h3>Monthly limit reached</h3>
          <p>
            You&apos;ve used all the listings included in your current plan
            this month. Upgrade from Billing &amp; Usage to keep generating,
            or wait for your monthly reset date shown on that page.
          </p>
          <h3>0 results found</h3>
          <p>
            Double-check the seller username is exact — it&apos;s their eBay
            handle, not their store&apos;s display name — then try a broader
            keyword.
          </p>
          <h3>Is this safe for my eBay account?</h3>
          <p>
            ListJet only reads public listings through eBay&apos;s official
            Browse API. It never lists, edits, or accesses your eBay account
            — you download a CSV and choose whether and when to upload it
            yourself.
          </p>
        </article>
      </div>
    </main>
  );
}
