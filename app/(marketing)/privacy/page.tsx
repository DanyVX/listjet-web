export const metadata = {
  title: "Privacy Policy — ListJet",
};

export default function Privacy() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container-narrow docs-content">
        <h1 className="h2" style={{ marginBottom: "0.5rem" }}>Privacy Policy</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "2rem" }}>
          Last updated: July 2026
        </p>

        <h2>What we collect</h2>
        <ul>
          <li><strong>Account info</strong> — your email address, used for login and account communication</li>
          <li><strong>Usage data</strong> — how many listings you&apos;ve generated, your current plan, and billing status</li>
          <li>
            <strong>Generation inputs</strong> — the supplier username, keyword, price
            filters, and pricing formula you enter when generating listings. These
            are used only to build your CSV and aren&apos;t shared or sold.
          </li>
          <li><strong>Payment data</strong> — handled entirely by Paddle (see below); we never see or store your card details</li>
        </ul>

        <h2>What we don&apos;t collect</h2>
        <p>
          We don&apos;t access your eBay seller account, your eBay
          credentials, or any private eBay data. ListJet only reads public
          listing data via eBay&apos;s official Browse API.
        </p>

        <h2>Who we share data with</h2>
        <ul>
          <li><strong>Supabase</strong> — hosts our authentication and account database</li>
          <li><strong>Paddle</strong> — processes payments and acts as merchant of record; see <a href="https://www.paddle.com/legal/privacy" target="_blank" rel="noreferrer">Paddle&apos;s Privacy Policy</a></li>
          <li><strong>Vercel &amp; Render</strong> — host our website and backend infrastructure</li>
          <li><strong>eBay</strong> — we send search requests to eBay&apos;s Browse API on your behalf; we don&apos;t send eBay any of your personal account information</li>
        </ul>
        <p>We don&apos;t sell your data to anyone, for any reason.</p>

        <h2>Cookies &amp; local storage</h2>
        <p>
          We store your login session and your light/dark theme preference in
          your browser. We don&apos;t use advertising or tracking cookies.
        </p>

        <h2>Data retention</h2>
        <p>
          We keep your account data for as long as your account is active.
          If you delete your account, your account and usage data are
          removed from our systems.
        </p>

        <h2>Your rights</h2>
        <p>
          You can request a copy of your data or ask us to delete your
          account at any time by emailing{" "}
          <a href="mailto:danybusiness948@gmail.com">danybusiness948@gmail.com</a>.
        </p>

        <h2>Changes to this policy</h2>
        <p>
          We may update this policy as ListJet evolves. Material changes
          will be reflected here with an updated date.
        </p>

        <h2>Contact</h2>
        <p>
          Questions about your data: <a href="mailto:danybusiness948@gmail.com">danybusiness948@gmail.com</a>
        </p>
      </div>
    </main>
  );
}
