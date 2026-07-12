-- ListJet — generation run history
--
-- Powers the Listings and Exports pages, and the dashboard's "needs
-- attention" panel, with real data instead of a permanent empty state.
-- One row per completed generation run.

create table if not exists generation_runs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  keyword         text,
  supplier        text,
  rows            int not null default 0,
  warning_count   int not null default 0,
  critical_count  int not null default 0,
  csv_size_bytes  int,
  total_value     numeric,
  created_at      timestamptz default now()
);

create index if not exists generation_runs_user_id_created_at_idx
  on generation_runs (user_id, created_at desc);

alter table generation_runs enable row level security;

create policy "users read own runs"
  on generation_runs for select
  using (auth.uid() = user_id);

create policy "users insert own runs"
  on generation_runs for insert
  with check (auth.uid() = user_id);
