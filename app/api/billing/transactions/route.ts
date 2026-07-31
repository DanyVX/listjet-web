import { NextRequest, NextResponse } from "next/server";
import { supabaseAdmin } from "@/lib/supabase";
import { PADDLE_API_HOST } from "@/lib/paddle";
import { reportError } from "@/lib/observability";

/**
 * GET /api/billing/transactions
 *
 * Returns the logged-in user's recent billing history from Paddle so the
 * "Invoices" card can show real data instead of a permanent placeholder.
 *
 * Paddle Billing has no separate "invoice" object — a completed
 * transaction *is* the invoice. We list transactions for the user's
 * Paddle customer, then fetch a short-lived PDF link per transaction:
 *
 *   GET https://api.paddle.com/transactions?customer_id={id}&...
 *   GET https://api.paddle.com/transactions/{id}/invoice   (PDF url)
 *
 * (Verify both paths against Paddle's current API reference — Developer
 * tools → API reference → Transactions — before shipping; endpoint
 * shapes have moved before as Paddle Billing evolved.)
 *
 * Env vars required:
 *   PADDLE_API_KEY — Paddle dashboard → Developer tools → Authentication.
 *                    The key already used by /api/cancel-subscription only
 *                    needs "Subscription (Write)". Reading transactions
 *                    here additionally needs "Transaction (Read)" — add
 *                    that scope to the existing key (or its replacement)
 *                    or every request here will get a 403 from Paddle
 *                    even though the key itself is present.
 */

const PADDLE_API_KEY = process.env.PADDLE_API_KEY ?? "";

// How many past transactions to show — the card is a quick-glance history,
// not a full ledger, and each row costs a second Paddle request (for the
// invoice PDF link) so we keep this modest.
const MAX_TRANSACTIONS = 12;

type PaddleTransaction = {
  id: string;
  status: string;
  currency_code?: string;
  billed_at?: string | null;
  created_at?: string;
  details?: { totals?: { grand_total?: string } };
};

export type BillingTransaction = {
  id: string;
  date: string;
  status: string;
  amount: string | null;
  invoiceUrl: string | null;
};

function formatAmount(grandTotal: string | undefined, currency: string | undefined): string | null {
  if (!grandTotal || !currency) return null;
  const minorUnits = Number(grandTotal);
  if (!Number.isFinite(minorUnits)) return null;
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minorUnits / 100);
  } catch {
    return `${(minorUnits / 100).toFixed(2)} ${currency}`;
  }
}

export async function GET(req: NextRequest) {
  const authHeader = req.headers.get("authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) {
    return NextResponse.json({ error: "Please log in to view your billing history." }, { status: 401 });
  }

  const admin = supabaseAdmin();
  const { data: authData, error: authError } = await admin.auth.getUser(token);
  if (authError || !authData.user) {
    return NextResponse.json({ error: "Your session expired — please log in again." }, { status: 401 });
  }

  const { data: userRow, error: userError } = await admin
    .from("users")
    .select("stripe_customer_id")
    .eq("id", authData.user.id)
    .single();

  if (userError || !userRow) {
    return NextResponse.json({ error: "Could not load your account." }, { status: 500 });
  }

  const customerId = userRow.stripe_customer_id as string | null;
  if (!customerId) {
    // Never subscribed (or not synced yet) — an empty, not-configured
    // history, distinct from a Paddle/config failure.
    return NextResponse.json({ transactions: [] });
  }

  if (!PADDLE_API_KEY) {
    return NextResponse.json(
      { error: "Billing history isn't configured yet.", configured: false },
      { status: 503 }
    );
  }

  try {
    const listUrl = new URL(`${PADDLE_API_HOST}/transactions`);
    listUrl.searchParams.set("customer_id", customerId);
    listUrl.searchParams.set("status", "paid,completed,past_due,canceled");
    listUrl.searchParams.set("order_by", "billed_at[DESC]");
    listUrl.searchParams.set("per_page", String(MAX_TRANSACTIONS));

    const listRes = await fetch(listUrl.toString(), {
      headers: { Authorization: `Bearer ${PADDLE_API_KEY}` },
    });
    const listData = await listRes.json().catch(() => ({}));

    if (!listRes.ok) {
      reportError("Paddle transactions list failed", { status: listRes.status, listData });
      return NextResponse.json(
        { error: "Couldn't load your billing history. Please try again." },
        { status: 502 }
      );
    }

    const rawTransactions: PaddleTransaction[] = listData?.data ?? [];

    // Fetch each transaction's invoice PDF link. Only issued invoices have
    // one, so a per-item failure here just means no download link for
    // that row — it should never take the whole list down.
    const withInvoices = await Promise.allSettled(
      rawTransactions.map(async (t) => {
        try {
          const invRes = await fetch(`${PADDLE_API_HOST}/transactions/${t.id}/invoice`, {
            headers: { Authorization: `Bearer ${PADDLE_API_KEY}` },
          });
          if (!invRes.ok) return null;
          const invData = await invRes.json().catch(() => ({}));
          return (invData?.data?.url as string | undefined) ?? null;
        } catch {
          return null;
        }
      })
    );

    const transactions: BillingTransaction[] = rawTransactions.map((t, i) => {
      const invoiceResult = withInvoices[i];
      return {
        id: t.id,
        date: t.billed_at || t.created_at || "",
        status: t.status,
        amount: formatAmount(t.details?.totals?.grand_total, t.currency_code),
        invoiceUrl: invoiceResult.status === "fulfilled" ? invoiceResult.value : null,
      };
    });

    return NextResponse.json({ transactions });
  } catch {
    return NextResponse.json(
      { error: "Couldn't reach Paddle. Please try again in a moment." },
      { status: 502 }
    );
  }
}
