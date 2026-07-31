import { Resend } from "resend";
import { reportError } from "@/lib/observability";
import { SITE_URL, SUPPORT_EMAIL } from "@/lib/site";

/*
 * Lifecycle email.
 *
 * Server-only — the Resend key must never reach a bundle. Every function
 * here is a no-op that returns false when RESEND_API_KEY is unset, so
 * local dev and CI don't send mail and no caller needs a conditional.
 *
 * Nothing here ever throws. An email is a side effect of a flow that has
 * already succeeded (a payment landed, a run finished); failing that
 * flow because a mail provider had a bad minute would be strictly worse
 * than the customer not getting an email. Failures are reported and
 * swallowed.
 *
 * Deliberately NOT here: password resets and email confirmation. Those
 * are Supabase Auth's, they're security-critical, and splitting them
 * across two providers is how you end up with a reset link that never
 * arrives.
 *
 * Plain text alongside HTML on every send — a text/plain part measurably
 * helps deliverability, and this is a young sending domain.
 */

const FROM = process.env.RESEND_FROM ?? `ListJet <onboarding@resend.dev>`;

function client(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  return key ? new Resend(key) : null;
}

/** Shared shell so every email looks the same and none of them look like
 *  a template someone forgot to fill in. */
function wrap(heading: string, bodyHtml: string, cta?: { href: string; label: string }): string {
  return `
<div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;max-width:520px;margin:0 auto;padding:32px 24px;color:#1A1A1E;line-height:1.6">
  <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;margin-bottom:28px">ListJet</div>
  <h1 style="font-size:20px;font-weight:600;letter-spacing:-0.02em;margin:0 0 16px">${heading}</h1>
  ${bodyHtml}
  ${
    cta
      ? `<p style="margin:28px 0"><a href="${cta.href}" style="display:inline-block;background:#E8590C;color:#fff;text-decoration:none;padding:11px 20px;border-radius:8px;font-weight:600;font-size:14px">${cta.label}</a></p>`
      : ""
  }
  <hr style="border:0;border-top:1px solid #E5E5E8;margin:32px 0 16px">
  <p style="font-size:12px;color:#76767C;margin:0">
    Questions? Just reply to this email, or write to
    <a href="mailto:${SUPPORT_EMAIL}" style="color:#B8410A">${SUPPORT_EMAIL}</a>.
  </p>
</div>`.trim();
}

async function send(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const resend = client();
  if (!resend || !to) return false;

  try {
    const { error } = await resend.emails.send({ from: FROM, to, subject, html, text });
    if (error) {
      reportError("resend send failed", error, { to, subject });
      return false;
    }
    return true;
  } catch (err) {
    reportError("resend threw", err, { to, subject });
    return false;
  }
}

/** Sent once, after signup. Points at the one action that matters. */
export function sendWelcomeEmail(to: string, name?: string): Promise<boolean> {
  const greeting = name ? `Welcome, ${name}.` : "Welcome to ListJet.";
  return send(
    to,
    "Welcome to ListJet — your first batch takes about two minutes",
    wrap(
      greeting,
      `<p style="margin:0 0 14px">You've got 25 free listings a month to try this with — no card needed.</p>
       <p style="margin:0 0 14px">The short version: point ListJet at any eBay seller, it prices every item and checks it against eBay's rules, and you get an upload-ready CSV. You review and edit everything before the file exists — nothing is ever uploaded to eBay on your behalf.</p>`,
      { href: `${SITE_URL}/tool`, label: "Generate your first batch" }
    ),
    `${greeting}\n\nYou've got 25 free listings a month to try this with — no card needed.\n\nPoint ListJet at any eBay seller, it prices every item and checks it against eBay's rules, and you get an upload-ready CSV. You review and edit everything before the file exists — nothing is ever uploaded to eBay on your behalf.\n\nStart here: ${SITE_URL}/tool\n\nQuestions? Reply to this email or write to ${SUPPORT_EMAIL}.`
  );
}

/** Sent when a subscription first goes active. */
export function sendUpgradeEmail(to: string, planName: string, monthlyListings: number): Promise<boolean> {
  return send(
    to,
    `You're on ListJet ${planName}`,
    wrap(
      `You're on ${planName}.`,
      `<p style="margin:0 0 14px">${monthlyListings.toLocaleString()} listings a month, with no separate daily cap — put them all through in one run if you want to.</p>
       <p style="margin:0 0 14px">Your allowance resets monthly. You can see what's left, download past invoices, or cancel any time from Billing.</p>`,
      { href: `${SITE_URL}/tool`, label: "Start a batch" }
    ),
    `You're on ListJet ${planName}.\n\n${monthlyListings.toLocaleString()} listings a month, with no separate daily cap — put them all through in one run if you want to.\n\nYour allowance resets monthly. See what's left, download invoices, or cancel any time: ${SITE_URL}/billing\n\nQuestions? Reply to this email or write to ${SUPPORT_EMAIL}.`
  );
}

/** Sent when Paddle reports a failed renewal. This is the highest-value
 *  email in the set — an unnoticed past_due becomes an involuntary
 *  cancellation, which is the cheapest churn there is to prevent. */
export function sendPaymentFailedEmail(to: string): Promise<boolean> {
  return send(
    to,
    "Your ListJet payment didn't go through",
    wrap(
      "Your last payment didn't go through.",
      `<p style="margin:0 0 14px">Your plan is still active for now — we'll retry automatically over the next few days. Updating your card is the fastest way to make sure nothing lapses.</p>
       <p style="margin:0 0 14px">If the retries don't succeed, the account drops to the free tier. Nothing is deleted: your stores, history and past exports all stay.</p>`,
      { href: `${SITE_URL}/billing`, label: "Update payment method" }
    ),
    `Your last ListJet payment didn't go through.\n\nYour plan is still active for now — we'll retry automatically over the next few days. Updating your card is the fastest way to make sure nothing lapses: ${SITE_URL}/billing\n\nIf the retries don't succeed, the account drops to the free tier. Nothing is deleted — your stores, history and past exports all stay.\n\nQuestions? Reply to this email or write to ${SUPPORT_EMAIL}.`
  );
}

/** Sent when a subscription is canceled. No win-back pitch — a plain,
 *  useful email is better received and leaves the door open. */
export function sendCanceledEmail(to: string): Promise<boolean> {
  return send(
    to,
    "Your ListJet subscription is canceled",
    wrap(
      "Your subscription is canceled.",
      `<p style="margin:0 0 14px">Your account is on the free tier now — 25 listings a month, up to 10 a day. Nothing was deleted: your stores, listing history and past CSV exports are all still there.</p>
       <p style="margin:0 0 14px">If something specific pushed you off, I'd genuinely like to know. Replying to this email reaches me directly.</p>`,
      { href: `${SITE_URL}/billing`, label: "Resubscribe any time" }
    ),
    `Your ListJet subscription is canceled.\n\nYour account is on the free tier now — 25 listings a month, up to 10 a day. Nothing was deleted: your stores, listing history and past CSV exports are all still there.\n\nIf something specific pushed you off, I'd genuinely like to know — replying to this email reaches me directly.\n\nResubscribe any time: ${SITE_URL}/billing`
  );
}
