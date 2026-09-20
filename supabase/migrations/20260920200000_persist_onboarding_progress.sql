create table if not exists public.onboarding_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stage text not null default 'boutique',
  site_url text,
  site_profile jsonb,
  selected_plan text not null default 'boutique',
  billing_interval text not null default 'monthly',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  constraint onboarding_progress_stage_check
    check (stage in ('boutique','lea','forfait','paiement','ligne','completed')),
  constraint onboarding_progress_plan_check
    check (selected_plan in ('essentiel','boutique','volume')),
  constraint onboarding_progress_billing_check
    check (billing_interval in ('monthly','yearly'))
);

alter table public.onboarding_progress enable row level security;

drop policy if exists "Users can read own onboarding progress" on public.onboarding_progress;
create policy "Users can read own onboarding progress"
  on public.onboarding_progress
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can create own onboarding progress" on public.onboarding_progress;
create policy "Users can create own onboarding progress"
  on public.onboarding_progress
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own onboarding progress" on public.onboarding_progress;
create policy "Users can update own onboarding progress"
  on public.onboarding_progress
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant select, insert, update on public.onboarding_progress to authenticated;

comment on table public.onboarding_progress is
  'Persistent onboarding state so users resume the exact last step across sessions and devices.';
