-- ListJet — per-store category-mapping rules
--
-- Lets a seller override which eBay category a listing lands in, keyed by
-- a keyword fragment matched against the search keyword used for that
-- run. Read by listjet-api's categories.resolve_category() — as the
-- highest-priority signal, ahead of the source item's own category and
-- the automatic title-match guess — via config.json's
-- categories.keyword_map (see listjet-api server.py's _write_run_config()
-- and /api/process-listings's category_map fetch).
--
-- Run this in the Supabase SQL Editor, after supabase-migration-stores.sql.

create table if not exists store_category_rules (
  id            uuid primary key default gen_random_uuid(),
  store_id      uuid not null references stores(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  -- Stored lowercased (enforced by the UI, not a DB constraint) so it
  -- matches resolve_category()'s lowercased search-keyword comparison.
  keyword       text not null,
  category_id   text not null,
  category_name text,
  created_at    timestamptz default now(),
  unique (store_id, keyword)
);

create index if not exists store_category_rules_store_id_idx on store_category_rules (store_id);

alter table store_category_rules enable row level security;

drop policy if exists "users manage own category rules" on store_category_rules;
create policy "users manage own category rules"
  on store_category_rules for all
  using (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()))
  with check (auth.uid() = user_id and store_id in (select id from stores where user_id = auth.uid()));

-- Verify after running:
--   select policyname, cmd from pg_policies where tablename = 'store_category_rules';
