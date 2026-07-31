import { pageMetadata, SUPPORT_EMAIL, supportMailto } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Terms of Service — ListJet",
  description: "The terms that govern your use of ListJet, including billing, acceptable use, and liability.",
  path: "/terms",
  noindex: true,
});

export default function Terms() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container-narrow docs-content">
        <h1 className="h2" style={{ marginBottom: "0.5rem" }}>Terms of Service</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "2rem" }}>
          Last updated: July 2026
        </p>

        <h2>1. What ListJet is</h2>
        <p>
          ListJet is a tool that searches a supplier&apos;s public eBay
          listings via eBay&apos;s official Browse API, applies pricing you
          configure, and generates a CSV file formatted for eBay&apos;s bulk
          upload tool. ListJet does not access, list on, or make changes to
          your eBay seller account. You review and upload the CSV yourself,
          entirely at your own discretion.
        </p>

        <h2>2. Accounts</h2>
        <p>
          You need an account to use ListJet. You&apos;re responsible for
          keeping your login credentials secure and for all activity under
          your account.
        </p>

        <h2>3. Subscriptions & billing</h2>
        <p>
          ListJet is billed monthly through <strong>Paddle.com</strong>, our
          payment provider, who acts as the merchant of record for all
          purchases. Paddle handles payment processing, taxes, and receipts.
          By subscribing, you also agree to{" "}
          <a href="https://www.paddle.com/legal/checkout-buyer-terms" target="_blank" rel="noreferrer">
            Paddle&apos;s Buyer Terms
          </a>.
        </p>
        <p>
          Each plan includes a monthly listing-generation limit. Generation
          stops once you reach your plan&apos;s limit until it resets or you
          upgrade. You can change or cancel your plan at any time from your
          Billing & Usage page; changes apply going forward, not
          retroactively.
        </p>

        <h2>4. Your responsibilities</h2>
        <p>
          You&apos;re responsible for what you list on eBay, including
          accuracy of titles, pricing, and compliance with eBay&apos;s own
          policies. ListJet builds a CSV based on the inputs you provide —
          it doesn&apos;t verify legality, trademark status, or suitability
          of the items you choose to source and list.
        </p>

        <h2>5. Acceptable use</h2>
        <p>
          Don&apos;t use ListJet to violate eBay&apos;s terms of service,
          scrape data outside of the official API we use, resell or share
          your account access, or attempt to disrupt or reverse-engineer the
          service. Violations of this section may result in immediate account
          suspension or termination, as described in Section 8.
        </p>

        <h2>6. No warranty</h2>
        <p>
          ListJet is provided &quot;as is.&quot; We don&apos;t guarantee
          uninterrupted availability, that generated listings will sell, or
          that pricing calculations are error-free — always review a batch
          before uploading it to eBay.
        </p>

        <h2>7. Limitation of liability</h2>
        <p>
          To the fullest extent permitted by law, ListJet isn&apos;t liable
          for indirect, incidental, or consequential damages arising from
          use of the service, including lost sales, eBay account actions, or
          pricing errors in generated listings.
        </p>

        <h2>8. Termination</h2>
        <p>
          You can stop using ListJet and cancel your subscription at any
          time. We may suspend or terminate accounts that violate these
          terms or eBay&apos;s policies.
        </p>

        <h2>9. Changes to these terms</h2>
        <p>
          We may update these terms as ListJet evolves. Continued use after
          an update means you accept the revised terms.
        </p>

        <h2>10. Contact</h2>
        <p>
          Questions about these terms: <a href={supportMailto()}>{SUPPORT_EMAIL}</a> or{" "}
          <a href="https://wa.me/14195737201">WhatsApp: +1 (419) 573-7201</a>
        </p>
      </div>
    </main>
  );
}
