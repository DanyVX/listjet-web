-- ListJet — move the eBay-side dedupe/usage registries off local disk
--
-- The Python API (listjet-api) previously kept two pieces of state as
-- local files next to the script: seen_items.db (SQLite — "has this item
-- already been listed?") and a JSON file tracking each eBay API keyset's
-- daily call count. Both broke in production: the API runs on Render's
-- FREE TIER, which has an ephemeral filesystem — every redeploy wipes
-- local files, silently resetting every customer's listing history to
-- zero. This migration moves both into this Supabase project, which
-- already survives deploys for everything else in the app.
--
-- These tables are written by the Python API's service-role key, not by
-- the web app or by end users directly — RLS is enabled with no policies
-- so only the service role (which bypasses RLS) can touch them.

-- ============================================================================
-- 1. Dedupe registry — "has this account already listed this item?"
-- ============================================================================
create table if not exists dedupe_seen_items (
  account_id      text not null default '',
  seller_item_id  text not null,
  first_seen      timestamptz not null default now(),
  sku             text not null default '',
  title           text not null default '',
  our_price       numeric not null default 0,
  ebay_item_num   text not null default '',
  primary key (account_id, seller_item_id)
);

alter table dedupe_seen_items enable row level security;
-- No policies added — service-role access only (bypasses RLS by design).
-- Regular authenticated/anon requests get zero rows and zero writes.

-- ============================================================================
-- 2. eBay keyset daily usage — ListJet's own API call accounting, not
--    customer data. Lower stakes (self-resets every day regardless), but
--    same root-cause fix while we're here.
-- ============================================================================
create table if not exists ebay_keyset_usage (
  usage_date    date not null,
  keyset_index  int  not null,
  calls         int  not null default 0,
  primary key (usage_date, keyset_index)
);

alter table ebay_keyset_usage enable row level security;

-- Atomically pick the least-used keyset still under the daily cap and
-- record one more call against it, in a single transaction — this is
-- what makes it safe for multiple concurrent /generate requests (each
-- running main.py as its own subprocess) to call at the same time without
-- two of them both grabbing the same "least used" slot.
--
-- Returns the chosen keyset index, or -1 if every keyset has hit the cap.
create or replace function pick_and_record_keyset(
  p_date date,
  p_n_keysets int,
  p_daily_limit int
) returns int
language plpgsql
security definer
as $$
declare
  v_idx int;
begin
  -- Make sure a row exists for every keyset today (idempotent — cheap to
  -- run on every call since it's a small, fixed number of keysets).
  insert into ebay_keyset_usage (usage_date, keyset_index, calls)
  select p_date, gs, 0
  from generate_series(0, greatest(p_n_keysets, 1) - 1) as gs
  on conflict (usage_date, keyset_index) do nothing;

  -- Lock and pick the least-used keyset still under the cap. SKIP LOCKED
  -- means a concurrent caller racing for the same row just moves on to
  -- the next-least-used keyset instead of blocking on it.
  select keyset_index into v_idx
  from ebay_keyset_usage
  where usage_date = p_date and calls < p_daily_limit
  order by calls asc
  limit 1
  for update skip locked;

  if v_idx is null then
    return -1;
  end if;

  update ebay_keyset_usage
  set calls = calls + 1
  where usage_date = p_date and keyset_index = v_idx;

  return v_idx;
end;
$$;
