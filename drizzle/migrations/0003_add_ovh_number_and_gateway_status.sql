alter table public.telephony_configs add column if not exists ovh_number text;

create unique index if not exists telephony_configs_ovh_number_unique
  on public.telephony_configs (ovh_number) where ovh_number is not null;

alter table public.calls add column if not exists business_id uuid;

create table if not exists public.gateway_status (
  business_id uuid primary key references auth.users(id) on delete cascade,
  asterisk_ok boolean not null default false,
  ovh_registered boolean not null default false,
  deepgram_ok boolean not null default false,
  last_call_id text,
  last_call_at timestamptz,
  diagnostics jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

grant select on public.gateway_status to authenticated;
grant all on public.gateway_status to service_role;

alter table public.gateway_status enable row level security;

create policy "gateway_status_owner_select"
  on public.gateway_status for select to authenticated
  using (business_id = auth.uid());