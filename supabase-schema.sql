-- ListJet Supabase schema — run this in the Supabase SQL editor
--
-- ⚠️ If you already ran an earlier version of this schema and have a live
-- `users` table, do NOT re-run this file — use supabase-migration-launch.sql
-- instead, which safely migrates an existing table. This file reflects the
-- target end state for a brand-new project only.

create table if not exists waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text unique not null,
  source     text default 'landing',
  created_at timestamptz default now()
);

-- Users table — one row per Supabase Auth user, id matches auth.users(id).
create table if not exists users (
  id                        uuid primary key references auth.users(id) on delete cascade,
  email                     text unique not null,
  plan                      text default 'none',
  -- ⚠️ Historical names. ListJet has never used Stripe — these columns
  -- predate the choice of Paddle and were never renamed. They hold Paddle
  -- values: customer id (ctm_…), subscription id (sub_…), and Paddle's
  -- subscription status. Renaming them is a breaking migration across
  -- several routes for zero functional gain.
  stripe_customer_id        text,
  stripe_subscription_id    text,
  stripe_subscription_status text,
  listings_used_this_month  int default 0,
  usage_reset_at            timestamptz default (now() + interval '1 month'),
  listings_used_today       int default 0,
  daily_usage_reset_at      timestamptz default now(),
  created_at                timestamptz default now()
);

-- Paddle webhook idempotency guard — prevents double-processing retries.
create table if not exists paddle_processed_events (
  event_id    text primary key,
  event_type  text not null,
  received_at timestamptz default now()
);

-- Lock all three tables down: service-role key only (API routes) by
-- default. `users` additionally grants authenticated users read access
-- to their own row only — see the policy below.
alter table waitlist enable row level security;
alter table users enable row level security;
alter table paddle_processed_events enable row level security;

create policy "users read own row"
  on users for select
  using (auth.uid() = id);

-- Auto-create a users row the moment someone signs up via Supabase Auth.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, plan, listings_used_this_month, usage_reset_at)
  values (new.id, new.email, 'none', 0, now() + interval '1 month')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

