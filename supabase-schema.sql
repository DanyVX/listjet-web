-- ListJet Supabase schema — run this in the Supabase SQL editor

create table if not exists waitlist (
  id         uuid primary key default gen_random_uuid(),
  email      text unique not null,
  source     text default 'landing',
  created_at timestamptz default now()
);

-- Users table (payment bridge — populated later, scaffolded now)
create table if not exists users (
  id                      uuid primary key default gen_random_uuid(),
  email                   text unique not null,
  plan                    text default 'free',
  stripe_customer_id      text,
  stripe_subscription_id  text,
  listings_used_this_month int default 0,
  created_at              timestamptz default now()
);

-- Lock both tables down: service-role key only (API routes), no public access
alter table waitlist enable row level security;
alter table users   enable row level security;
