-- Daily usage tracking for per-plan daily listing limits.
-- Run this in the Supabase SQL editor on an EXISTING project.
-- (New projects get these columns from supabase-schema.sql.)
-- Until this runs, /api/process-listings enforces monthly limits only.

alter table public.users
  add column if not exists listings_used_today integer not null default 0,
  add column if not exists daily_usage_reset_at timestamptz not null default now();
