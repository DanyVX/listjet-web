-- ListJet — persist generated CSV files to Supabase Storage
--
-- Previously the eBay CSV / tracking CSV a generation run produced only ever
-- lived in memory on the client (state.result.ebay_csv.content) for a single
-- download — nothing was kept server-side, so the Exports page and the
-- run-detail page (/listings/[id]) had no way to offer a re-download. This
-- migration adds storage *paths* to generation_runs; the actual file bytes
-- live in Supabase Storage, not in Postgres.
--
-- ============================================================================
-- MANUAL STEP REQUIRED — Supabase Storage bucket (cannot be done via SQL)
-- ============================================================================
-- Creating a Storage bucket is not exposed as SQL — buckets are created via
-- the Supabase Dashboard (Storage → New bucket) or the Management API, not a
-- SQL statement you can run from the SQL editor. This migration does NOT
-- create the bucket. Before this feature works in production, a human must:
--
--   1. In the Supabase Dashboard, go to Storage and create a bucket named
--      exactly:  run-exports
--      - Set it to PRIVATE (do not make it public).
--
--   2. Object path convention used by the app:
--        {user_id}/{run_id}/ebay.csv
--        {user_id}/{run_id}/tracking.csv
--
--   3. Add storage RLS policies restricting each user to their own prefix.
--      Storage policies are ordinary RLS policies on storage.objects, so
--      these CAN be created via SQL (either the Dashboard's policy editor or
--      by running the statements below in the SQL editor) — run them after
--      the bucket exists:
--
--      create policy "users read own run-exports"
--        on storage.objects for select
--        using (
--          bucket_id = 'run-exports'
--          and auth.uid()::text = (storage.foldername(name))[1]
--        );
--
--      create policy "users insert own run-exports"
--        on storage.objects for insert
--        with check (
--          bucket_id = 'run-exports'
--          and auth.uid()::text = (storage.foldername(name))[1]
--        );
--
--      create policy "users update own run-exports"
--        on storage.objects for update
--        using (
--          bucket_id = 'run-exports'
--          and auth.uid()::text = (storage.foldername(name))[1]
--        )
--        with check (
--          bucket_id = 'run-exports'
--          and auth.uid()::text = (storage.foldername(name))[1]
--        );
--
--      create policy "users delete own run-exports"
--        on storage.objects for delete
--        using (
--          bucket_id = 'run-exports'
--          and auth.uid()::text = (storage.foldername(name))[1]
--        );
--
--      (storage.foldername(name) splits the object path on "/" and returns
--      it as a text[], so foldername(name)[1] is the {user_id} segment of
--      the {user_id}/{run_id}/ebay.csv convention above.)
-- ============================================================================

alter table generation_runs
  add column if not exists ebay_csv_path text,
  add column if not exists tracking_csv_path text;

-- The app inserts a generation_runs row first (to get its id), then uploads
-- the CSVs and writes the resulting paths back onto that same row — so
-- owners need update rights on their own runs, which the original
-- generation-runs migration never granted (insert + select only).
create policy "users update own runs"
  on generation_runs for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
