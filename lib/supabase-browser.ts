"use client";

import { createClient } from "@supabase/supabase-js";

// Browser-side client (anon key only). Safe to import in client components.
// Session is persisted in localStorage automatically by supabase-js.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabaseBrowser = createClient(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
