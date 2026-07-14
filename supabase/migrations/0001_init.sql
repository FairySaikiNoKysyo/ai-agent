-- AI Agent — workspace items the agent reads/writes via tools.
-- Run in Supabase: SQL Editor > paste > Run.

create extension if not exists "pgcrypto"; -- gen_random_uuid()

create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  session_id text not null,                 -- scopes data to a browser session
  title      text not null,
  content    text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists items_session_idx
  on public.items (session_id, created_at desc);

-- RLS ON, NO policies → the anon/public key has ZERO access to this table.
-- All access is server-side only, via the service-role key, and scoped by
-- session_id in app code. (Project demonstrates server-mediated access; the
-- companion "support-assistant" project demonstrates RLS-based access.)
alter table public.items enable row level security;
