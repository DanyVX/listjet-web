"use client";

import { useCallback, useEffect, useState } from "react";
import { PADDLE_CLIENT_TOKEN, PADDLE_ENV, priceIdFor, type BillingCycle } from "@/lib/paddle";
import type { PlanId } from "@/lib/plans";
import { track } from "@/lib/analytics";

declare global {
  interface Window {
    Paddle?: {
      Environment: { set: (env: string) => void };
      Initialize: (opts: { token: string }) => void;
      Checkout: {
        open: (opts: {
          items: { priceId: string; quantity: number }[];
          customData?: Record<string, string>;
          customer?: { email?: string };
          settings?: { displayMode?: string; theme?: string; successUrl?: string };
        }) => void;
      };
    };
  }
}

/**
 * Loads Paddle.js once and returns openCheckout(plan, userId, email).
 * The Supabase userId is attached as customData so the webhook can
 * map the subscription back to the right account.
 */
export function usePaddle() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!PADDLE_CLIENT_TOKEN) {
      setError("Payments aren't configured yet.");
      return;
    }
    if (window.Paddle) {
      setReady(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
    script.async = true;
    script.onload = () => {
      try {
        if (PADDLE_ENV === "sandbox") window.Paddle!.Environment.set("sandbox");
        window.Paddle!.Initialize({ token: PADDLE_CLIENT_TOKEN });
        setReady(true);
      } catch {
        setError("Payment system failed to start.");
      }
    };
    script.onerror = () => setError("Couldn't load the payment system.");
    document.head.appendChild(script);
  }, []);

  const openCheckout = useCallback(
    (
      plan: Exclude<PlanId, "none">,
      userId: string,
      email: string,
      storeCount = 1,
      cycle: BillingCycle = "monthly"
    ) => {
      const priceId = priceIdFor(plan, cycle);
      if (!window.Paddle || !priceId) {
        setError("This plan isn't available yet.");
        return;
      }
      // Fired here rather than at each button so every entry point into
      // checkout (billing page, pricing page, upgrade prompts) is counted.
      track("checkout_started", { plan, cycle, stores: Math.max(1, Math.floor(storeCount)) });

      window.Paddle.Checkout.open({
        // Quantity carries how many stores the subscription includes — the
        // webhook reads it back into users.store_limit (see
        // app/api/paddle-webhook/route.ts).
        items: [{ priceId, quantity: Math.max(1, Math.floor(storeCount)) }],
        customData: { userId },
        customer: email ? { email } : undefined,
        settings: {
          displayMode: "overlay",
          theme: document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light",
          successUrl: `${window.location.origin}/billing?checkout=success`,
        },
      });
    },
    []
  );

  return { ready, error, openCheckout };
}
