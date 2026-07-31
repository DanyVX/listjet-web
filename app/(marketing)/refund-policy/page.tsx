import { pageMetadata, SUPPORT_EMAIL, supportMailto } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Refund Policy — ListJet",
  description: "How cancellations work and when ListJet subscription charges can be refunded.",
  path: "/refund-policy",
  noindex: true,
});

export default function RefundPolicy() {
  return (
    <main className="section" style={{ paddingTop: "3rem" }}>
      <div className="container-narrow docs-content">
        <h1 className="h2" style={{ marginBottom: "0.5rem" }}>Refund Policy</h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "2rem" }}>
          Last updated: July 2026
        </p>

        <h2>Cancel any time</h2>
        <p>
          You can cancel your ListJet subscription at any time from your
          Billing & Usage page. Cancelling stops future billing — you
          keep access to your current plan until the end of the billing
          period you&apos;ve already paid for.
        </p>

        <h2>Refunds</h2>
        <p>
          Because plans are billed monthly and usage resets each cycle, we
          don&apos;t offer refunds for partial months already in progress.
          If you believe you were charged in error, or ListJet genuinely
          didn&apos;t work as described, contact us within 14 days of the
          charge and we&apos;ll review your request and respond within 2
          business days.
        </p>

        <h2>How refunds are processed</h2>
        <p>
          All payments are handled by <strong>Paddle</strong>, our payment
          provider and merchant of record. Approved refunds are issued back
          to your original payment method through Paddle, typically within
          a few business days.
        </p>

        <h2>How to request one</h2>
        <p>
          Email <a href={supportMailto()}>{SUPPORT_EMAIL}</a> or message us on{" "}
          <a href="https://wa.me/14195737201">WhatsApp: +1 (419) 573-7201</a> with
          your account email and a short description of the issue.
        </p>
      </div>
    </main>
  );
}
