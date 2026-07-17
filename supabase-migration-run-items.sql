-- ListJet — per-listing rows for a generation run
--
-- generation_runs only ever stored aggregate counts (rows, warning_count,
-- total_value), so there was no way to open a past run and see what was
-- actually in it. This table stores one row per listing generated,
-- mirroring the ListingSummary shape the frontend already gets back from
-- /generate — no new backend work, just persisting what's already there.
--
-- Deliberately NOT storing description_html or the full CSV/tracking file
-- contents here (that stays download-at-generation-time only, per the
-- existing Exports page copy) — this is a lightweight read-only index of
-- what was in a run, not a durable copy of the export itself.

create table if not exists generation_run_items (
  id            uuid primary key default gen_random_uuid(),
  run_id        uuid not null references generation_runs(id) on delete cascade,
  user_id       uuid not null references auth.users(id) on delete cascade,
  row_index     int not null,
  item_id       text,
  sku           text,
  title         text,
  price         numeric,
  source_price  numeric,
  category      text,
  category_name text,
  image         text,
  created_at    timestamptz default now()
);

create index if not exists generation_run_items_run_id_idx
  on generation_run_items (run_id, row_index);

alter table generation_run_items enable row level security;

create policy "users read own run items"
  on generation_run_items for select
  using (auth.uid() = user_id);

create policy "users insert own run items"
  on generation_run_items for insert
  with check (auth.uid() = user_id);
