"use client";

import { createBrowserClient } from "@supabase/ssr";

/*
 * Browser-side client (anon key only). Safe to import in client components.
 *
 * MUST be createBrowserClient from @supabase/ssr, NOT createClient from
 * @supabase/supabase-js.
 *
 * The difference is where the session is stored. createClient puts it in
 * localStorage, which the server can never see. createBrowserClient puts
 * it in cookies, which are sent with every request — and middleware.ts
 * reads exactly those cookies to decide whether to serve a protected page.
 *
 * With localStorage, login succeeded and then the redirect to /dashboard
 * bounced straight back to /login forever: the client had a session, the
 * middleware could not see it, and neither side was wrong on its own.
 *
 * The API surface is identical, so every existing supabaseBrowser.auth.*
 * and .from() call keeps working unchanged.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabaseBrowser = createBrowserClient(url, anonKey);
