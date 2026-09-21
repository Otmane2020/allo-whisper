-- Sales agenda, voice CRM actions and learning telemetry.
alter table if exists public.public_demo_meetings
  add column if not exists source text not null default 'landing',
  add column if not exists prospect_id uuid references public.sales_prospects(id) on delete set null,
  add column if not exists status text not null default 'requested',
  add column if not exists need text,
  add column if not exists note text,
  add column if not exists updated_at timestamptz not null default now();

create index if not exists public_demo_meetings_prospect_idx on public.public_demo_meetings(prospect_id);
create index if not exists public_demo_meetings_status_idx on public.public_demo_meetings(status);

create table if not exists public.customer_voice_appointments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null,
  call_id text not null,
  name text not null,
  phone text not null,
  requested_at text not null,
  reason text not null,
  status text not null default 'requested',
  created_at timestamptz not null default now()
);
create index if not exists customer_voice_appointments_business_idx on public.customer_voice_appointments(business_id, created_at desc);

create table if not exists public.voice_learning_events (
  id uuid primary key default gen_random_uuid(),
  business_id uuid,
  call_id text not null,
  call_purpose text,
  prospect_id uuid references public.sales_prospects(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists voice_learning_events_call_idx on public.voice_learning_events(call_id);
create index if not exists voice_learning_events_purpose_idx on public.voice_learning_events(call_purpose, created_at desc);

alter table public.customer_voice_appointments enable row level security;
alter table public.voice_learning_events enable row level security;
