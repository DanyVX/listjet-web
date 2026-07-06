export const metadata = {
  title: "Refund Policy — ListJet",
};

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
          Billing &amp; Usage page. Cancelling stops future billing — you
          keep access to your current plan until the end of the billing
          period you&apos;ve already paid for.
        </p>

        <h2>Refunds</h2>
        <p>
          Because plans are billed monthly and usage resets each cycle, we
          don&apos;t offer refunds for partial months already in progress.
          If you believe you were charged in error, or ListJet genuinely
          didn&apos;t work as described, contact us within 14 days of the
          charge and we&apos;ll look into it in good faith.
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
          Email <a href="mailto:danybusiness948@gmail.com">danybusiness948@gmail.com</a> with
          your account email and a short description of the issue.
        </p>
      </div>
    </main>
  );
}
