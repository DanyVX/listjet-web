# ListJet Web — Deploy Guide

## Run locally (2 min)
```bash
npm install
npm run dev        # → http://localhost:3000
```
The site works fully without Supabase — the waitlist form will just show
"Server not configured yet" until you add env vars.

## Set up Supabase (Day 4 — 10 min)
1. supabase.com → New project (free tier)
2. SQL Editor → paste and run `supabase-schema.sql` (in this repo)
3. Project Settings → API → copy:
   - Project URL
   - service_role key (secret!)
4. Create `.env.local` from `.env.local.example` and paste both values
5. Restart dev server → submit a test email → check Table Editor → waitlist

## Deploy to Vercel (10 min)
1. Push this folder to a GitHub repo
2. vercel.com → Add New Project → import the repo
3. Framework preset: Next.js (auto-detected). No build config needed.
4. Environment Variables → add:
   - NEXT_PUBLIC_SUPABASE_URL
   - SUPABASE_SERVICE_ROLE_KEY
5. Deploy. Every push to main auto-deploys from now on.

## Custom domain (Day 7)
Vercel project → Settings → Domains → add yours → follow the DNS
instructions (CNAME to cname.vercel-dns.com). Propagation: minutes to hours.

## What's already wired
- Light/dark theme: system-default, toggle in nav, persists, no flash (FOUC-safe)
- Waitlist: validation, rate limiting (5/min/IP), duplicate emails handled gracefully
- `users` table scaffolded in schema for the Stripe bridge (week 2)
- SEO: metadata + OpenGraph tags on every page
