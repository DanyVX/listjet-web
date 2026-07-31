-- ListJet — async generation jobs
--
-- WHY THIS EXISTS
-- ---------------
-- Generation used to run inside the HTTP request: the browser held an SSE
-- stream open to a Vercel function (300s ceiling) which held a stream open
-- to the Python service (170s streaming budget). That works for small runs
-- and structurally cannot work for the ones we actually sell — the plans go
-- up to 3,000 listings/month and a run can be 200+ items, each needing its
-- own eBay API round trip. Past a certain size the request simply dies, and
-- there is no timeout value that fixes it because the ceiling isn't ours.
--
-- It also meant closing the tab killed the run.
--
-- So: the request now only ENQUEUES. A worker in the Python service claims
-- the job and runs it with no request attached, writing progress back here
-- for the UI to poll. Runs can take as long as they take, and the customer
-- can navigate away and come back.
--
-- QUOTA
-- -----
-- Reservation still happens synchronously at enqueue time (the existing
-- reserve_listing_usage path) so a user can't queue ten jobs that each
-- assume the full remaining allowance. `granted` records what was reserved
-- so the worker can release the unused portion when it finishes. If the
-- worker dies mid-job, reap_stale_generation_jobs() below returns it.

create table if not exists generation_jobs (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  store_id     uuid not null references stores(id) on delete cascade,
  status       text not null default 'queued'
               check (status in ('queued','running','succeeded','failed','canceled')),
  -- The sanitized GenerateRequest body. Sanitized because it's replayed by
  -- the worker verbatim: anything the client could smuggle in here would be
  -- trusted later, so the enqueue route rebuilds it field by field rather
  -- than storing req.body wholesale.
  request      jsonb not null,
  -- Quota reserved for this job at enqueue. The worker releases
  -- (granted - rows_actually_produced) on completion.
  granted      int not null,
  -- Latest progress event, for the polling UI. Same @@EVT@@ payload shapes
  -- the SSE stream emitted, so the existing pipeline components render it
  -- unchanged. Also carries cancel_requested, which the worker checks
  -- between items.
  progress     jsonb,
  -- Final payload MINUS the CSV bodies — those go to storage via the
  -- existing generation_runs/run-exports path. Keeping multi-MB CSVs out of
  -- this row matters: the UI polls it every 2s.
  result       jsonb,
  error        text,
  -- The generation_runs row this job produced, once it has one.
  run_id       uuid references generation_runs(id) on delete set null,
  created_at   timestamptz not null default now(),
  started_at   timestamptz,
  finished_at  timestamptz,
  -- Heartbeat, written by the worker while running. Drives stale detection:
  -- a job whose worker was killed mid-run stops updating this.
  heartbeat_at timestamptz
);

-- The worker's claim query: oldest queued job first.
create index if not exists generation_jobs_queued_idx
  on generation_jobs (status, created_at)
  where status = 'queued';

-- The UI's "do I have anything running?" query.
create index if not exists generation_jobs_user_active_idx
  on generation_jobs (user_id, status, created_at desc);

create index if not exists generation_jobs_store_active_idx
  on generation_jobs (store_id, status);

alter table generation_jobs enable row level security;

-- Read-only for owners. Every write goes through the service role: the
-- worker owns status transitions, and letting a client write status would
-- let them mark a job 'succeeded' (skipping quota reconciliation) or
-- 'queued' (re-running work they already paid for).
create policy "users read own jobs"
  on generation_jobs for select
  using (auth.uid() = user_id);


-- ─────────────────────────────────────────────────────────────
-- Atomic claim
-- ─────────────────────────────────────────────────────────────
-- A plain "SELECT oldest queued, then UPDATE it" races: two workers (or one
-- worker across two poll ticks that overlap) both read the same row and both
-- run the job, double-spending eBay quota and producing duplicate listings.
--
-- FOR UPDATE SKIP LOCKED is the standard fix — the second caller skips the
-- row being claimed rather than blocking on it, so concurrent workers get
-- different jobs instead of serialising.
create or replace function public.claim_generation_job()
returns generation_jobs
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job generation_jobs;
begin
  select * into v_job
  from generation_jobs
  where status = 'queued'
  order by created_at
  for update skip locked
  limit 1;

  if not found then
    return null;
  end if;

  update generation_jobs
     set status       = 'running',
         started_at   = now(),
         heartbeat_at = now()
   where id = v_job.id
  returning * into v_job;

  return v_job;
end;
$$;


-- ─────────────────────────────────────────────────────────────
-- Stale job reaper
-- ─────────────────────────────────────────────────────────────
-- If the worker process dies mid-job (Render restart, deploy, OOM) the row
-- is stranded in 'running' forever: the user sees a permanent spinner and
-- the reserved quota is never returned. Nothing else would ever notice,
-- because the thing that would have noticed is the process that died.
--
-- The worker calls this on each poll tick. Returns the reaped rows so the
-- caller can release their quota — this function deliberately does NOT
-- touch usage counters itself, keeping all quota math in one place
-- (reserve/release_listing_usage) rather than splitting it across
-- functions that could drift.
create or replace function public.reap_stale_generation_jobs(p_stale_seconds int default 900)
returns setof generation_jobs
language plpgsql
security definer
set search_path = public
as $$
begin
  return query
  update generation_jobs
     set status      = 'failed',
         error       = 'The worker stopped responding — your quota has been returned. Please retry.',
         finished_at = now()
   where status = 'running'
     and coalesce(heartbeat_at, started_at, created_at) < now() - make_interval(secs => p_stale_seconds)
  returning *;
end;
$$;


-- Service-role only. These bypass RLS by design, so they must not be
-- callable by a logged-in client.
revoke all on function public.claim_generation_job() from public, authenticated, anon;
revoke all on function public.reap_stale_generation_jobs(int) from public, authenticated, anon;
grant execute on function public.claim_generation_job() to service_role;
grant execute on function public.reap_stale_generation_jobs(int) to service_role;
