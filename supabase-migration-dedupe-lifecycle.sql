-- Preserve existing records without suggesting they were uploaded to eBay.
alter table dedupe_seen_items add column if not exists state text not null default 'legacy_processed';
alter table dedupe_seen_items add column if not exists updated_at timestamptz not null default now();
alter table dedupe_seen_items drop constraint if exists dedupe_seen_items_state_check;
alter table dedupe_seen_items add constraint dedupe_seen_items_state_check
  check (state in ('previewed', 'rejected', 'exported', 'confirmed_uploaded', 'legacy_processed'));

-- Called only by the server after verifying the user's session. The function
-- checks ownership and uses the persisted result, never client-supplied IDs.
create or replace function mark_generation_exported(p_job_id uuid, p_user_id uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_job generation_jobs%rowtype; v_count integer;
begin
  select * into v_job from generation_jobs where id = p_job_id and user_id = p_user_id;
  if not found then raise exception 'Job not found' using errcode = 'P0002'; end if;
  if v_job.status is distinct from 'succeeded' or v_job.result->>'status' is distinct from 'success'
     or coalesce(v_job.result->'validation'->>'can_export', 'false') <> 'true'
     or coalesce(v_job.result->'validation'->>'critical_count', '-1') <> '0'
     or jsonb_typeof(v_job.result->'listings') is distinct from 'array' then
    raise exception 'Job is not eligible for export' using errcode = '22023';
  end if;
  insert into dedupe_seen_items (account_id, seller_item_id, state, updated_at)
  select distinct v_job.store_id::text, upper(trim(item->>'item_id')), 'exported', now()
  from jsonb_array_elements(v_job.result->'listings') as item
  where coalesce(trim(item->>'item_id'), '') <> ''
  on conflict (account_id, seller_item_id) do update
    set state = case when dedupe_seen_items.state = 'confirmed_uploaded' then 'confirmed_uploaded' else 'exported' end,
        updated_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;
revoke all on function mark_generation_exported(uuid, uuid) from public, anon, authenticated;
grant execute on function mark_generation_exported(uuid, uuid) to service_role;

-- Unknown is safer than claiming a reservation was released before confirmation.
alter table generation_jobs add column if not exists quota_status text not null default 'unknown';
alter table generation_jobs add column if not exists error_code text;
