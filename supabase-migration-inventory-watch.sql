-- ListJet — supplier stock/price watch
--
-- Lets a seller manually re-check whether a supplier's eBay listing (the
-- one a ListJet-generated inventory row was sourced from) is still
-- available and at what price. Read-only against the supplier's own
-- public listing via the existing /item-preview lookup — no eBay account
-- access is introduced by this (or any) migration.
--
-- Run this in the Supabase SQL Editor, after supabase-migration-inventory-items.sql.

alter table inventory_items
  add column if not exists source_item_id    text,
  add column if not exists last_checked_at   timestamptz,
  add column if not exists supplier_available boolean,
  add column if not exists supplier_price     numeric;

-- source_price already exists on generation_run_items but not on
-- inventory_items — needed here too so a "Check supplier" comparison has
-- the original price to compare supplier_price against.
alter table inventory_items
  add column if not exists source_price numeric;

-- No RLS change needed — inventory_items' existing "for all" owner policy
-- (see supabase-migration-inventory-items.sql) already covers new columns
-- on the same table.

-- Verify after running:
--   select column_name from information_schema.columns
--   where table_name = 'inventory_items'
--     and column_name in ('source_item_id', 'source_price', 'last_checked_at', 'supplier_available', 'supplier_price');
--   -- expect all 5 rows
