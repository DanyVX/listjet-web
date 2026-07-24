-- ListJet — per-store inventory (ListJet-sourced + manually-added)
--
-- generation_run_items is deliberately a write-once historical snapshot
-- per run (see its own header comment) — RLS there is select+insert only,
-- on purpose. This table is different on purpose: it's the live,
-- editable inventory view for a store, seeded from generation runs AND
-- addable by hand for listings the seller made outside ListJet — a
-- customer's inventory should reflect their whole store, not just what
-- ListJet generated.
--
-- No eBay account access is introduced by this (or any) migration —
-- rows here are either copied from ListJet's own already-generated data
-- or typed in directly by the seller.
--
-- Run this in the Supabase SQL Editor, after supabase-migration-stores.sql
-- and supabase-migration-run-items.sql.

create table if not exists inventory_items (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  -- 'listjet' rows are seeded from a generation run and can be edited via
  -- the CSV live-edit flow (they have a real originally-generated CSV
  -- backing them); 'manual' rows are typed in directly by the seller for
  -- listings made outside ListJet and only support simple field edits.
  source        text not null check (source in ('listjet', 'manual')),
  run_item_id   uuid references generation_run_items(id) on delete set null,
  sku           text,
  title         text not null,
  price         numeric,
  quantity      int not null default 1,
  category      text,
  category_name text,
  image         text,
  status        text not null default 'active' check (status in ('active', 'sold', 'ended')),
  notes         text,
  created_at    timestamptz default now(),
  updated_at    timestamptz default now()
);

create index if not exists inventory_items_store_id_idx on inventory_items (store_id);

alter table inventory_items enable row level security;

drop policy if exists "users manage own inventory items" on inventory_items;
create policy "users manage own inventory items"
  on inventory_items for all
  using (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()))
  with check (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));
-- Full CRUD for the owner (unlike generation_run_items' deliberately
-- restricted write-once model) — this table exists specifically to be
-- edited: status changes, manual entries, and (eventually) CSV-driven
-- field edits all go through ordinary client-side updates gated by RLS.

-- Keep updated_at current on every edit.
create or replace function public.touch_inventory_items_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists inventory_items_touch_updated_at on inventory_items;
create trigger inventory_items_touch_updated_at
  before update on inventory_items
  for each row execute function public.touch_inventory_items_updated_at();

-- Verify after running:
--   select policyname, cmd from pg_policies where tablename = 'inventory_items';
--   select tgname from pg_trigger where tgrelid = 'inventory_items'::regclass;
