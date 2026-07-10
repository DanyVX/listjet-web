-- ListJet — atomic usage reservation (race-condition fix)
-- Run this in the Supabase SQL Editor AFTER supabase-migration-daily-usage.sql
-- (this depends on the listings_used_today / daily_usage_reset_at columns
-- it adds — run that migration first if you haven't already).
--
-- ─────────────────────────────────────────────────────────────
-- WHY THIS EXISTS
-- ─────────────────────────────────────────────────────────────
-- /api/process-listings used to enforce quota with a plain read-then-write:
--   1. SELECT listings_used_this_month
--   2. compute remaining, reject if <= 0
--   3. call the (up to 5 minute) generation backend
--   4. UPDATE listings_used_this_month = used + rows
--
-- Two concurrent requests (double-click, two tabs, a retried request) both
-- read the same "used" value in step 1 before either writes back in step 4,
-- so both pass the check and both generate up to their full remaining
-- quota — a customer can generate well over their plan's limit just by
-- firing overlapping requests. The functions below close that gap by
-- reserving capacity atomically (a single locked UPDATE) *before* calling
-- the backend, then releasing whatever wasn't actually used afterward.

create or replace function public.reserve_listing_usage(
  p_user_id        uuid,
  p_requested      int,
  p_monthly_limit  int,
  p_daily_limit    int,
  p_daily_tracking boolean
) returns table (
  granted           int,
  monthly_used      int,
  monthly_remaining int,
  daily_used        int,
  daily_remaining   int
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used            int;
  v_reset_at        timestamptz;
  v_used_today      int;
  v_daily_reset_at  timestamptz;
  v_grant           int;
begin
  if p_requested <= 0 then
    raise exception 'p_requested must be positive';
  end if;

  -- FOR UPDATE locks this user's row for the rest of the transaction, so a
  -- second concurrent call for the same user blocks here until the first
  -- one commits — turning the check-then-act race into a serial queue of
  -- one instead of two independent reads racing a shared write.
  select listings_used_this_month, usage_reset_at,
         coalesce(listings_used_today, 0), coalesce(daily_usage_reset_at, now())
    into v_used, v_reset_at, v_used_today, v_daily_reset_at
    from users
   where id = p_user_id
   for update;

  if not found then
    raise exception 'user % not found', p_user_id;
  end if;

  if v_reset_at is null or v_reset_at <= now() then
    v_used := 0;
    v_reset_at := now() + interval '1 month';
  end if;

  if p_daily_tracking and v_daily_reset_at <= now() then
    v_used_today := 0;
    v_daily_reset_at := date_trunc('day', now() at time zone 'utc') + interval '1 day';
  end if;

  v_grant := least(
    p_requested,
    greatest(0, p_monthly_limit - v_used),
    case when p_daily_tracking then greatest(0, p_daily_limit - v_used_today)
         else p_requested end
  );

  update users set
    listings_used_this_month = v_used + v_grant,
    usage_reset_at            = v_reset_at,
    listings_used_today       = case when p_daily_tracking then v_used_today + v_grant
                                      else listings_used_today end,
    daily_usage_reset_at      = case when p_daily_tracking then v_daily_reset_at
                                      else daily_usage_reset_at end
  where id = p_user_id;

  return query select
    v_grant,
    v_used + v_grant,
    p_monthly_limit - (v_used + v_grant),
    v_used_today + (case when p_daily_tracking then v_grant else 0 end),
    case when p_daily_tracking then p_daily_limit - (v_used_today + v_grant) else null end;
end;
$$;

-- Give back whatever was reserved but not actually used — called after the
-- generation finishes (or fails outright) with the difference between what
-- was granted and the real row count the pipeline produced.
create or replace function public.release_listing_usage(
  p_user_id        uuid,
  p_release        int,
  p_daily_tracking boolean
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_release <= 0 then
    return;
  end if;
  update users set
    listings_used_this_month = greatest(0, listings_used_this_month - p_release),
    listings_used_today      = case when p_daily_tracking
                                     then greatest(0, listings_used_today - p_release)
                                     else listings_used_today end
  where id = p_user_id;
end;
$$;

-- These are only ever called from API routes using the service-role key.
-- Explicitly grant to service_role and revoke from everyone else so a
-- logged-in user can't invoke them directly via the client SDK.
revoke all on function public.reserve_listing_usage(uuid, int, int, int, boolean) from public, authenticated, anon;
revoke all on function public.release_listing_usage(uuid, int, boolean) from public, authenticated, anon;
grant execute on function public.reserve_listing_usage(uuid, int, int, int, boolean) to service_role;
grant execute on function public.release_listing_usage(uuid, int, boolean) to service_role;
