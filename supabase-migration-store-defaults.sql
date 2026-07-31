-- ListJet — per-store generation defaults
--
-- Today every generation starts from the same hardcoded DEFAULT_PRICING /
-- form defaults in app/tool/page.tsx, and the only memory across runs is
-- the localStorage autosave — which is per-browser, dies with the cache,
-- and is scoped to a draft rather than to the store.
--
-- Sellers do not work that way. A parts store in the UK has a settled
-- dispatch time, return window, shipping service and margin that are the
-- same on every single run; retyping them per batch is pure friction and
-- an easy place to make an expensive mistake.
--
-- So: one jsonb blob per store holding whatever the tool wants to
-- pre-fill. jsonb rather than 15 typed columns because this is UI form
-- state, not something the database or the Python pipeline ever queries
-- or joins on — adding a field later should not need a migration.
--
-- Validation stays in the app (app/api/stores/defaults). The database's
-- job here is storage and ownership, and the column is nullable so
-- "never configured" stays distinct from "configured to empty".
--
-- Safe to run on a live project. Existing stores get NULL and keep the
-- current behaviour of falling back to the hardcoded defaults.

alter table stores
  add column if not exists generation_defaults jsonb;

comment on column stores.generation_defaults is
  'Per-store pre-fill for the generation form (pricing strategy, shipping, returns, description theme). App-validated; nullable means never configured.';

-- No RLS policy is added, on purpose. `stores` has a select policy only —
-- every write goes through /api/stores with the service-role client, which
-- is what makes the paid store limit unbypassable (see
-- supabase-migration-stores.sql). Adding an update policy for
-- `authenticated` here so the browser could write this column directly
-- would open every other column on the row to client-side writes too,
-- including `status`. Defaults are saved via PATCH /api/stores instead.

-- ─────────────────────────────────────────────────────────────
-- Welcome-email idempotency
-- ─────────────────────────────────────────────────────────────
-- The welcome email is triggered by the client after signup (there's no
-- server-side hook on Supabase Auth signup we control), so the trigger
-- can fire more than once — a double-submit, a retried request, or a
-- customer signing up, bouncing, and coming back.
--
-- A timestamp rather than a boolean: knowing WHEN it went out is what
-- lets you answer "did this customer ever actually receive anything?"
-- when they say they got no email. Set only after a successful send, so
-- a provider outage leaves it null and the next attempt retries.
alter table users
  add column if not exists welcome_email_sent_at timestamptz;
