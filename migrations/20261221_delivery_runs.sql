create table if not exists public.delivery_runs (
  token_hash text primary key,
  stops jsonb not null,
  revision integer not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '48 hours'
);

alter table public.delivery_runs enable row level security;

revoke all on public.delivery_runs from anon, authenticated;
grant select, insert, update, delete on public.delivery_runs to service_role;
