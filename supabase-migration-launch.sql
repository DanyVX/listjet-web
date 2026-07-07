-- ListJet — production readiness migration
-- Run this in the Supabase SQL Editor (Project → SQL Editor → New query).
-- Safe to run on an existing `users` table: every step is guarded with
-- IF NOT EXISTS / IF EXISTS so it won't fail if partially applied already.
--
-- ⚠️ Read this whole file before running. Section 2 (id fix) requires your
-- `users` table to currently be empty or for you to accept re-keying rows —
-- see the note there before running in a table with real customer data.

-- ─────────────────────────────────────────────────────────────
-- 1. Add columns the app code already depends on
-- ─────────────────────────────────────────────────────────────
alter table users
  add column if not exists usage_reset_at timestamptz default (now() + interval '30 days'),
  add column if not exists stripe_subscription_status text;

-- App treats "no active plan" as plan = 'none', not 'free'.
alter table users
  alter column plan set default 'none';

update users set plan = 'none' where plan = 'free';

-- ─────────────────────────────────────────────────────────────
-- 2. Fix the primary key to reference auth.users(id)
-- ─────────────────────────────────────────────────────────────
-- The original schema used `id uuid primary key default gen_random_uuid()`,
-- which is disconnected from the Supabase Auth user id every query in the
-- app actually filters on (`.eq("id", session.user.id)`). If this table
-- already has rows, their `id` values are almost certainly NOT the auth id,
-- and this step will not silently fix that — it only changes the
-- constraint going forward. If you have existing rows, reconcile them by
-- hand first (match on `email`, then `update users set id = auth_id`).
--
-- If your `users` table is currently empty or pre-launch, this is safe to
-- run as-is.

do $$
begin
  if not exists (
    select 1 from information_schema.table_constraints
    where table_name = 'users' and constraint_type = 'FOREIGN KEY'
      and constraint_name = 'users_id_fkey'
  ) then
    alter table users
      add constraint users_id_fkey foreign key (id) references auth.users(id) on delete cascade;
  end if;
end $$;

alter table users alter column id drop default;

-- ─────────────────────────────────────────────────────────────
-- 3. Row Level Security — the critical fix
-- ─────────────────────────────────────────────────────────────
-- RLS was enabled with zero policies defined, which means either:
--  (a) every browser read silently returns nothing (app looks broken), or
--  (b) someone added a permissive policy that leaks every user's row to
--      every other logged-in user (data breach).
-- This defines the correct, minimal policy: a user may read only their
-- own row. No insert/update/delete policy is granted to authenticated
-- users — all writes go through the service-role key in API routes.

alter table users enable row level security;

drop policy if exists "users read own row" on users;
create policy "users read own row"
  on users for select
  using (auth.uid() = id);

-- Explicitly confirm no other policies exist that could over-grant access.
-- Run this after applying to verify only the one policy above is present:
--   select policyname, cmd, qual from pg_policies where tablename = 'users';

-- ─────────────────────────────────────────────────────────────
-- 4. Auto-create a users row on signup
-- ─────────────────────────────────────────────────────────────
-- Nothing in the app currently inserts into `users` when someone signs up
-- via Supabase Auth. Every dashboard/billing/generate query assumes the
-- row already exists. This trigger creates it the moment auth.users gets
-- a new row, with `id` matching the auth id so RLS and every app query
-- line up correctly.

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.users (id, email, plan, listings_used_this_month, usage_reset_at)
  values (new.id, new.email, 'none', 0, now() + interval '30 days')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─────────────────────────────────────────────────────────────
-- 5. Webhook idempotency — prevent double-processing Paddle retries
-- ─────────────────────────────────────────────────────────────
create table if not exists paddle_processed_events (
  event_id   text primary key,
  event_type text not null,
  received_at timestamptz default now()
);

alter table paddle_processed_events enable row level security;
-- No policies = no access from the browser at all (service-role only,
-- which bypasses RLS). This table is never read by client code.

-- ─────────────────────────────────────────────────────────────
-- Verify after running:
--   select column_name from information_schema.columns where table_name = 'users';
--   select policyname, cmd from pg_policies where tablename = 'users';
--   select tgname from pg_trigger where tgrelid = 'auth.users'::regclass;
-- ─────────────────────────────────────────────────────────────
