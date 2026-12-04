-- Run before deploying either sector-0 branch. Progress is overwritten by the
-- worker, so cancellation must have its own column. Preserve legacy requests.
alter table public.generation_jobs
  add column if not exists cancel_requested boolean not null default false;

update public.generation_jobs
   set cancel_requested = true
 where status = 'running' and progress @> '{"cancel_requested": true}'::jsonb;
