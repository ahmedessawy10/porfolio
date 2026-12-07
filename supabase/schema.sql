-- Portfolio visit analytics
-- Run once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Safe to re-run.

create extension if not exists pgcrypto;

-- One row per tracked link you give out with a job application.
create table if not exists public.tracked_links (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,60}$'),
  company     text not null,
  job_title   text,
  notes       text,
  created_at  timestamptz not null default now()
);

-- One row per page view.
create table if not exists public.visits (
  id                uuid primary key,              -- generated in the browser, used to update duration
  created_at        timestamptz not null default now(),
  visitor_id        text not null,                 -- anonymous id kept in a cookie (repeat visitor detection)
  path              text not null,
  referrer          text,
  ref               text,                          -- tracked link slug, if any
  ip                text,
  country           text,
  region            text,
  city              text,
  timezone          text,
  device_type       text,                          -- mobile | tablet | desktop
  os                text,
  browser           text,
  user_agent        text,
  language          text,
  screen            text,
  is_bot            boolean not null default false,
  duration_seconds  integer
);

create index if not exists visits_created_at_idx on public.visits (created_at desc);
create index if not exists visits_ref_idx        on public.visits (ref) where ref is not null;
create index if not exists visits_visitor_idx    on public.visits (visitor_id);

-- Lock both tables down: RLS on with NO policies means the public
-- (publishable/anon) key can neither read nor write. The site's server
-- uses the secret key, which bypasses RLS.
alter table public.visits        enable row level security;
alter table public.tracked_links enable row level security;
