-- ListJet — multi-store support
--
-- Turns ListJet from "one implicit store per account" into real
-- multi-store: a subscription can own several eBay store profiles
-- (different supplier, pricing, categories, marketplace per store),
-- fully isolated from each other. This migration adds the `stores`
-- table, threads `store_id` through the existing run-history tables, and
-- adds the billing-side store allowance column plus the atomic function
-- that enforces it.
--
-- Run this in the Supabase SQL Editor. Safe to run on a live project with
-- existing users/rows — every existing user is automatically backfilled
-- with exactly one default store, and every existing generation_runs /
-- generation_run_items row is attached to it, so nothing breaks or
-- orphans for current customers.
--
-- No eBay account linking is introduced by this (or any planned) phase —
-- `ebay_seller_username` below is a free-text label the customer types
-- in, purely for their own reference in the store switcher.
--
-- ─────────────────────────────────────────────────────────────
-- WHY THE BACKFILLED STORE'S id EQUALS THE USER'S id
-- ─────────────────────────────────────────────────────────────
-- The Python API's dedupe registry (dedupe_seen_items) is keyed by an
-- opaque "account_id" string that, until now, was always literally the
-- Supabase user id (see app/api/process-listings/route.ts's
-- `body.account_id = userId`). Going forward, the web app sends the
-- *store's* id as account_id instead, so ListJet's own dedupe registry
-- stays isolated per store instead of per customer. Minting each
-- customer's first/default store with id = their user id means every
-- existing dedupe_seen_items row is already correctly keyed to that
-- store — no changes needed to that table or to listjet-api at all.

-- ─────────────────────────────────────────────────────────────
-- 1. The stores table
-- ─────────────────────────────────────────────────────────────
create table if not exists stores (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references auth.users(id) on delete cascade,
  name                  text not null default 'My Store',
  -- Only EBAY_US is buildable end-to-end today — the UK-expansion
  -- migration widens this (and country/currency/site_id below) once
  -- categories/search/CSV headers actually support EBAY_GB.
  marketplace           text not null default 'EBAY_US' check (marketplace = 'EBAY_US'),
  country               text not null default 'US',
  currency              text not null default 'USD',
  site_id               text not null default 'US',   -- File Exchange Action(SiteID=...) value
  ebay_seller_username  text,                          -- informational label only; ListJet never connects to eBay accounts
  status                text not null default 'active' check (status in ('active', 'archived')),
  created_at            timestamptz default now()
);

create index if not exists stores_user_id_idx on stores (user_id);

alter table stores enable row level security;

drop policy if exists "users read own stores" on stores;
create policy "users read own stores"
  on stores for select
  using (auth.uid() = user_id);
-- No insert/update/delete policy for `authenticated` — same convention as
-- the `users` table: all writes go through the service-role
-- create_store_if_within_limit() function below (§4) or the /api/stores
-- route, so the store-count limit can't be bypassed by a direct client
-- insert.

-- ─────────────────────────────────────────────────────────────
-- 2. store_id on the existing run-history tables, with backfill
-- ─────────────────────────────────────────────────────────────
alter table generation_runs      add column if not exists store_id uuid references stores(id) on delete cascade;
alter table generation_run_items add column if not exists store_id uuid references stores(id) on delete cascade;
alter table users                add column if not exists store_limit int not null default 1;

-- One default store per existing user, id == user id (see note above).
insert into stores (id, user_id, name, marketplace, country, currency, site_id)
select id, id, 'My Store', 'EBAY_US', 'US', 'USD', 'US'
from users
where not exists (select 1 from stores s where s.user_id = users.id);

update generation_runs      set store_id = user_id where store_id is null;
update generation_run_items set store_id = user_id where store_id is null;

alter table generation_runs      alter column store_id set not null;
alter table generation_run_items alter column store_id set not null;

create index if not exists generation_runs_store_id_idx on generation_runs (store_id);
create index if not exists generation_run_items_store_id_idx on generation_run_items (store_id);

-- ─────────────────────────────────────────────────────────────
-- 3. RLS: require BOTH user ownership and store ownership
-- ─────────────────────────────────────────────────────────────
-- Keeps the original auth.uid() = user_id check (cheap, and correct on
-- its own today) and adds a second, independent check that the row's
-- store actually belongs to the caller — so a bug in one check alone
-- can't leak data across a customer's own stores, let alone across
-- customers.
drop policy if exists "users read own runs" on generation_runs;
create policy "users read own runs"
  on generation_runs for select
  using (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

drop policy if exists "users insert own runs" on generation_runs;
create policy "users insert own runs"
  on generation_runs for insert
  with check (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

drop policy if exists "users update own runs" on generation_runs;
create policy "users update own runs"
  on generation_runs for update
  using (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()))
  with check (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

drop policy if exists "users read own run items" on generation_run_items;
create policy "users read own run items"
  on generation_run_items for select
  using (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

drop policy if exists "users insert own run items" on generation_run_items;
create policy "users insert own run items"
  on generation_run_items for insert
  with check (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

-- ─────────────────────────────────────────────────────────────
-- 4. Store creation, gated atomically against the customer's paid limit
-- ─────────────────────────────────────────────────────────────
-- Same FOR UPDATE row-lock pattern as reserve_listing_usage() (see
-- supabase-migration-atomic-usage.sql) — the row lock and the insert
-- happen in the same transaction, so two concurrent "create a store"
-- calls for a customer sitting at their limit can't both read "1 under
-- limit" and both insert.
create or replace function public.create_store_if_within_limit(
  p_user_id     uuid,
  p_name        text,
  p_marketplace text,
  p_country     text,
  p_currency    text,
  p_site_id     text
) returns table (
  store_id    uuid,
  granted     boolean,
  store_count int,
  store_limit int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_limit  int;
  v_count  int;
  v_new_id uuid;
begin
  -- Qualified as users.store_limit, not bare store_limit — this function's
  -- own RETURNS TABLE(..., store_limit int) clause implicitly declares a
  -- plpgsql variable of that same name, so an unqualified reference here
  -- is ambiguous between the column and that variable (Postgres raises
  -- "column reference is ambiguous" at call time). Qualifying always
  -- resolves to the table column.
  select users.store_limit into v_limit from users where id = p_user_id for update;
  if not found then
    raise exception 'user % not found', p_user_id;
  end if;

  select count(*) into v_count from stores where user_id = p_user_id and status = 'active';

  if v_count >= v_limit then
    return query select null::uuid, false, v_count, v_limit;
    return;
  end if;

  insert into stores (user_id, name, marketplace, country, currency, site_id)
  values (p_user_id, coalesce(nullif(trim(p_name), ''), 'My Store'), p_marketplace, p_country, p_currency, p_site_id)
  returning id into v_new_id;

  return query select v_new_id, true, v_count + 1, v_limit;
end;
$$;

revoke all on function public.create_store_if_within_limit(uuid, text, text, text, text, text) from public, authenticated, anon;
grant execute on function public.create_store_if_within_limit(uuid, text, text, text, text, text) to service_role;

-- ─────────────────────────────────────────────────────────────
-- Verify after running:
--   select count(*) from users u where not exists (select 1 from stores s where s.id = u.id);  -- expect 0
--   select count(*) from generation_runs where store_id is null;                                -- expect 0
--   select count(*) from generation_run_items where store_id is null;                            -- expect 0
--   select policyname, cmd from pg_policies where tablename in ('stores','generation_runs','generation_run_items');
-- ─────────────────────────────────────────────────────────────
