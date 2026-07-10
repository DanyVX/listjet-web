# ListJet Web — Deploy & Launch Guide

## Run locally
```bash
npm install
npm run dev        # → http://localhost:3000
```
Copy `.env.local.example` to `.env.local` and fill in real values — the
app needs Supabase auth to work at all past the marketing pages.

## Database setup (Supabase)
1. supabase.com → your project → SQL Editor
2. **New project:** run `supabase-schema.sql` — creates `users`,
   `waitlist`, `paddle_processed_events`, RLS policies, and the
   auto-create-on-signup trigger.
   **Existing project with a live `users` table:** run
   `supabase-migration-launch.sql` instead — it safely migrates an
   existing table without dropping data. Read the comments at the top
   of that file before running it. Then run
   `supabase-migration-daily-usage.sql` to add the per-day usage
   columns for daily plan limits (new projects get them from the
   schema file). Finally run `supabase-migration-atomic-usage.sql` —
   it adds the `reserve_listing_usage` / `release_listing_usage`
   functions `/api/process-listings` uses to enforce plan limits
   atomically. **Required**: without it, `/generate` fails closed with
   a 503 rather than silently skipping quota enforcement.
3. Verify afterward:
   ```sql
   select column_name from information_schema.columns where table_name = 'users';
   select policyname, cmd from pg_policies where tablename = 'users';
   select tgname from pg_trigger where tgrelid = 'auth.users'::regclass;
   ```
   You should see `usage_reset_at` and `stripe_subscription_status` as
   columns, a `users read own row` select policy, and an
   `on_auth_user_created` trigger.
4. Project Settings → API → copy the Project URL, anon public key, and
   service_role key into `.env.local`.
5. Authentication → Providers → Email: decide whether to require email
   confirmation. The auth page handles both cases, but test whichever
   one you choose before launch.

## Payments setup (Paddle)
1. paddle.com → create Starter / Professional / Business products with
   monthly prices matching `lib/plans.ts` ($19 / $49 / $99). The Free
   tier needs no Paddle product; Enterprise is contact-only. Copy each
   price id (`pri_...`) into `.env.local`.
2. Developer tools → Authentication → create an API key with
   **Subscription (Write)** permission → `PADDLE_API_KEY`.
3. Developer tools → Notifications → create a destination:
   - URL: `https://YOUR-DOMAIN/api/paddle-webhook`
   - Events: `subscription.activated`, `subscription.updated`,
     `subscription.canceled`
   - Copy the signing secret → `PADDLE_WEBHOOK_SECRET`.
4. Client-side Settings → get your client-side token →
   `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN`.
5. **Test the whole loop in sandbox first**: `NEXT_PUBLIC_PADDLE_ENV=sandbox`,
   checkout with a Paddle test card, confirm the webhook fires and the
   user's `plan` updates in Supabase, then cancel and confirm it reverts
   to `none` (the Free tier) at period end.
6. **Going live**: flip `NEXT_PUBLIC_PADDLE_ENV=production`, and create a
   *separate* live-mode webhook destination in Paddle pointing at the
   same URL (sandbox and production have independent webhook configs).
   Confirm your Paddle account is approved for live payments.

## ListJet Python API (the tool backend)
`PYTHON_API_URL` must point at your deployed backend (e.g.
`https://listjet-api.onrender.com`), and `PYTHON_API_KEY` must match
`LISTJET_API_KEY` on that service. On Render's free tier the service
sleeps after 15 minutes idle — the first generation after a sleep can
take 30–60s to wake up. Consider a paid tier before launch if that
delay would be a bad first impression for paying customers.

## Deploy to Vercel
1. Push this repo to GitHub.
2. vercel.com → Add New Project → import the repo. Next.js is
   auto-detected, no build config needed.
3. Settings → Environment Variables → add every variable from
   `.env.local.example` with real production values.
4. Deploy. Every push to `main` auto-deploys from here on.

## Before accepting real payments — checklist
- [ ] `supabase-migration-launch.sql` applied and verified (see queries above)
- [ ] `supabase-migration-daily-usage.sql` and `supabase-migration-atomic-usage.sql` applied
- [ ] Every env var in `.env.local.example` set in Vercel with real values
- [ ] `NEXT_PUBLIC_PADDLE_ENV=production` and Paddle account approved for live mode
- [ ] Live-mode webhook destination created in Paddle, pointing at your real domain
- [ ] Full loop tested end-to-end in **sandbox**: signup → checkout → webhook → plan active → generate a listing → cancel → plan reverts
- [ ] Same loop re-tested in **production** with a real card before opening signups
- [ ] Backend (`PYTHON_API_URL`) reachable and warmed up
- [ ] Someone is watching Vercel function logs for the first week for webhook failures

## Custom domain
Vercel project → Settings → Domains → add yours → follow the DNS
instructions (CNAME to cname.vercel-dns.com). Propagation: minutes to
hours. Remember to update the Paddle webhook URL and
`metadataBase`/OG URLs in `app/layout.tsx` if the domain changes.
