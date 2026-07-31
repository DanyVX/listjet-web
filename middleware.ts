import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Server-side route protection.
 *
 * Every app page already checks auth client-side, but that check only runs
 * AFTER the bundle loads — so an unauthenticated visitor briefly sees the
 * app shell before being bounced, and any page that forgets the check is
 * simply unprotected. This runs at the edge before a page is served, so
 * there is no flash and no way to forget.
 *
 * It only gates NAVIGATION. API routes keep verifying the bearer token
 * themselves (see app/api/process-listings/*) — this deliberately doesn't
 * touch /api, because those are called with an Authorization header rather
 * than a cookie, and gating them here would break server-to-server calls.
 *
 * The client-side checks stay as a fallback: cookies can be present but
 * expired, and only the API call proves the session is genuinely live.
 */

const PROTECTED = [
  "/admin",
  "/dashboard",
  "/tool",
  "/inventory",
  "/listings",
  "/exports",
  "/billing",
  "/settings",
  "/stores",
  "/categories",
  "/feedback",
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (!PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  // Supabase may need to refresh the auth cookie during getUser(); the
  // refreshed cookies have to be copied onto the outgoing response or the
  // browser keeps the stale ones and every subsequent request re-refreshes.
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getUser() (not getSession()) — it revalidates against Supabase rather
  // than trusting whatever the cookie claims, so a forged or expired cookie
  // can't walk past this.
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user) {
    const loginUrl = new URL("/login", request.url);
    // Preserve where they were headed, including any query string, so
    // signing in drops them exactly where they meant to go instead of a
    // generic dashboard.
    loginUrl.searchParams.set("next", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  return response;
}

export const config = {
  // Skip static assets and API routes entirely — running an auth round-trip
  // for every image request would add latency for no benefit.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico|txt|xml)$).*)"],
};
