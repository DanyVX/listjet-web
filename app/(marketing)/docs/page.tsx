import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Docs — ListJet",
  description: "How to generate your first bulk eBay listing CSV with ListJet.",
  path: "/docs",
});

const howToSchema = {
  "@context": "https://schema.org",
  "@type": "HowTo",
  name: "How to generate bulk eBay listings with ListJet",
  description:
    "Create an account, choose a plan, generate listings from any eBay seller, and upload the CSV through eBay Seller Hub.",
  step: [
    { "@type": "HowToStep", name: "Create an account", text: "Sign up with your email — nothing else to set up." },
    { "@type": "HowToStep", name: "Choose a plan", text: "Every account starts on the Free plan (25 listings/month). Upgrade to Starter, Professional, or Business from Billing & Usage when you need more volume." },
    { "@type": "HowToStep", name: "Generate listings", text: "Enter the supplier's eBay username, keyword, filters, and your pricing formula, then click generate." },
    { "@type": "HowToStep", name: "Review pricing", text: "Every listing is priced automatically by your margin formula, accounting for fees, ads, and target profit." },
    { "@type": "HowToStep", name: "Export your CSV", text: "Download the CSV — it's already formatted for eBay's bulk upload tool." },
    { "@type": "HowToStep", name: "Upload to eBay", text: "Upload the file in eBay Seller Hub and review the result file eBay returns." },
  ],
};

export default function Docs() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(howToSchema) }}
      />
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
          <a href="#export">5. Review & export your CSV</a>
          <a href="#upload">6. Upload to eBay</a>
          <a href="#usage">Plans & usage</a>
          <a href="#troubleshooting">Troubleshooting</a>
          <a href="#ebay-errors">eBay upload errors</a>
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
            Go to the <a href="/signup">sign-up page</a> and create an account
            with your email. That&apos;s it — there&apos;s nothing else to set
            up before you can look around your dashboard.
          </p>

          <h2 id="plan">2. Choose a plan</h2>
          <p>
            Every account starts on the <strong>Free plan</strong> — 100
            listings a month, 10 a day, no card required — so you can
            generate right away. When you need more volume, open{" "}
            <a href="/billing">Billing & Usage</a> in your dashboard and
            upgrade to Starter, Professional, or Business. Your plan
            determines your monthly allowance and daily cap — nothing else
            changes between plans.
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
            <li>
              <strong>Location / ZIP</strong> — the ship-from location shown on
              your listings. This feeds eBay&apos;s shipping-time estimates and
              distance-based search filters, so use the ZIP you actually ship from
            </li>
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
            <strong>Source buffer</strong> pads the source price slightly —
            supplier prices can change between when you generate a batch and
            when your listing actually sells, and the buffer absorbs those
            small moves so you don&apos;t end up below margin.{" "}
            <strong>Offset</strong> adds a flat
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

          <h2 id="export">5. Review & export your CSV</h2>
          <p>
            Once a run finishes, you&apos;ll see the listings it built —
            titles, prices, and total list value. Nothing is uploaded to
            eBay automatically. Download the CSV, and it&apos;s already
            formatted for eBay&apos;s bulk upload tool. Curious what the
            output looks like before running a batch?{" "}
            <a href="/sample-listjet-export.csv" download>
              Download a sample CSV
            </a>{" "}
            with demo data.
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

          <h2 id="usage">Plans & usage</h2>
          <p>
            Your <a href="/billing">Billing & Usage</a> page shows how
            many listings you&apos;ve generated this month against your
            plan&apos;s limit, and when it resets. You can change plans there
            any time — the new limit applies right away.{" "}
            <a href="/pricing">See plans →</a>
          </p>

          <h2 id="troubleshooting">Troubleshooting</h2>
          <h3>Daily limit reached</h3>
          <p>
            Your daily cap matches your plan&apos;s full monthly allowance, so
            you can put an entire month&apos;s listings through in a single day
            or a few large runs. If you hit it, it resets at midnight UTC — or
            upgrade from <a href="/billing">Billing & Usage</a> for a higher
            allowance.
          </p>
          <h3>Monthly limit reached</h3>
          <p>
            You&apos;ve used all the listings included in your current plan
            this month. Upgrade from Billing & Usage to keep generating,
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

          <h2 id="ebay-errors">Common eBay upload errors</h2>
          <p>
            eBay validates every row when you upload the CSV and returns a
            result file listing anything it rejected. These are the
            rejections sellers hit most, and how to fix them:
          </p>
          <h3>&quot;Missing required item specifics&quot;</h3>
          <p>
            Some categories require specifics like Brand, Type, or MPN that
            the source listing didn&apos;t expose. Upload the rest of the
            batch, then fill the missing specifics for the flagged items in
            Seller Hub — eBay tells you exactly which fields it wants.
          </p>
          <h3>&quot;Invalid category ID&quot;</h3>
          <p>
            eBay occasionally renumbers categories. Re-run the batch so it
            picks up current category mappings; if a single row keeps
            failing, look up the current category in eBay&apos;s category
            tree and correct that row before re-uploading.
          </p>
          <h3>&quot;Condition not valid for this category&quot;</h3>
          <p>
            Certain categories only accept specific conditions (for example,
            some don&apos;t allow &quot;Used&quot;). Adjust the condition
            filter in your generation run for those categories.
          </p>
          <h3>&quot;Image could not be processed&quot;</h3>
          <p>
            The source listing&apos;s photo URL expired between generation
            and upload. Regenerate the affected items, or replace the photo
            URL in that row before re-uploading.
          </p>
          <h3>&quot;Duplicate listing&quot;</h3>
          <p>
            eBay blocks identical fixed-price listings on one account.
            ListJet skips items it has already generated for you, but items
            you listed manually before using ListJet can still collide —
            end the older listing or change the new title.
          </p>
          <h3>VeRO / policy flags</h3>
          <p>
            If a brand is enrolled in eBay&apos;s VeRO program, eBay may
            block or remove the listing regardless of how it was created.
            Don&apos;t relist items that were flagged — repeated VeRO strikes
            put your account at risk.
          </p>
        </article>
      </div>
    </main>
  );
}
