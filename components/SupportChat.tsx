"use client";

import { useEffect } from "react";
import { supabaseBrowser } from "@/lib/supabase-browser";

/*
 * Crisp live chat.
 *
 * Renders nothing and loads nothing unless NEXT_PUBLIC_CRISP_WEBSITE_ID
 * is set, so local dev and preview deploys never open a chat window into
 * the real support inbox.
 *
 * Loaded from a client effect rather than a <script> in the layout so it
 * lands after hydration and doesn't compete with first paint — a support
 * widget is never worth a slower landing page.
 *
 * Identity is set when there's a session so a conversation arrives with
 * an email attached instead of "Visitor #4821". Only the email — nothing
 * about plan, usage or stores goes into a third party.
 */

const CRISP_ID = process.env.NEXT_PUBLIC_CRISP_WEBSITE_ID ?? "";

declare global {
  interface Window {
    $crisp?: unknown[];
    CRISP_WEBSITE_ID?: string;
  }
}

export default function SupportChat() {
  useEffect(() => {
    if (!CRISP_ID) return;
    // Guard against a second mount (route change, fast refresh) queueing
    // a duplicate script tag.
    if (document.getElementById("crisp-sdk")) return;

    window.$crisp = window.$crisp || [];
    window.CRISP_WEBSITE_ID = CRISP_ID;

    const script = document.createElement("script");
    script.id = "crisp-sdk";
    script.src = "https://client.crisp.chat/l.js";
    script.async = true;
    document.head.appendChild(script);

    supabaseBrowser.auth.getSession().then(({ data }) => {
      const email = data.session?.user.email;
      // Pushed onto the queue; Crisp replays it once the SDK is ready, so
      // this works regardless of whether the script has loaded yet.
      if (email) window.$crisp?.push(["set", "user:email", [email]]);
    });
  }, []);

  return null;
}
