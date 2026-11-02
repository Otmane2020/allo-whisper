-- Prospection : demandes de devis séparées des demandes Standard.
create table if not exists public.prospection_quote_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  company_name text not null,
  contact_email text not null,
  estimated_calls text not null,
  needs text not null,
  status text not null default 'new' check (status in ('new','reviewing','quoted','accepted','closed')),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.prospection_quote_requests enable row level security;
revoke all on public.prospection_quote_requests from anon, authenticated;
create index if not exists prospection_quote_requests_status_idx on public.prospection_quote_requests(status, updated_at desc);
