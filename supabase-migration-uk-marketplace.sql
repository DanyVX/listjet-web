-- ListJet — widen stores.marketplace to allow EBAY_GB
--
-- supabase-migration-stores.sql deliberately restricted `stores.marketplace`
-- to 'EBAY_US' only, since nothing in listjet-api or listjet-web could
-- actually generate a correct UK listing yet. UK support has now landed
-- in both repos (category taxonomy, currency, CSV site header, fee
-- schedule, location/postcode validation) — widen the constraint so a
-- store can actually be created with marketplace = 'EBAY_GB'.
--
-- Run this in the Supabase SQL Editor, after supabase-migration-stores.sql.
--
-- IMPORTANT — the exact eBay File Exchange header tokens for the UK site
-- (SiteID/Country/Version) were not independently confirmed against
-- eBay's own documentation while building this (see the UK-expansion plan
-- notes and listjet-api/core/config.py's _FILE_EXCHANGE_VERSION comment).
-- Confirm those are correct — via a real/sandbox UK upload or a current
-- eBay UK seller's own template — before directing real customers to
-- create UK stores.

alter table stores drop constraint if exists stores_marketplace_check;
alter table stores add constraint stores_marketplace_check
  check (marketplace in ('EBAY_US', 'EBAY_GB'));

-- Verify after running:
--   select conname, pg_get_constraintdef(oid) from pg_constraint
--   where conrelid = 'stores'::regclass and conname = 'stores_marketplace_check';
