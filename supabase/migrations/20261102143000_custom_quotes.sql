-- Parcours devis personnalisé, sans tarification ni paiement automatique.
alter table public.onboarding_progress drop constraint if exists onboarding_progress_stage_check;
alter table public.onboarding_progress add constraint onboarding_progress_stage_check
  check (stage in ('boutique','lea','devis','devis_envoye','forfait','paiement','ligne','completed'));

create table if not exists public.onboarding_quote_requests (
  business_id uuid primary key references auth.users(id) on delete cascade,
  company_name text not null,
  website text,
  agent_name text,
  contact_email text not null,
  contact_phone text not null,
  contact_name text,
  call_volume text not null,
  line_preference text not null,
  needs text not null,
  comments text,
  status text not null default 'new' check (status in ('new','reviewing','quoted','accepted','closed')),
  notified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.onboarding_quote_requests enable row level security;
-- Aucun droit direct : les demandes passent par des fonctions serveur authentifiées.
revoke all on public.onboarding_quote_requests from anon, authenticated;
create index if not exists onboarding_quote_requests_status_idx
  on public.onboarding_quote_requests(status, updated_at desc);
