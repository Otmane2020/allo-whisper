alter table public.telephony_configs
  add column if not exists provisioning_status text not null default 'not_requested',
  add column if not exists requested_number_mode text,
  add column if not exists requested_prefix text,
  add column if not exists existing_number text,
  add column if not exists connection_mode text,
  add column if not exists line_request_submitted_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_provisioning_status_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_provisioning_status_check
      check (provisioning_status in ('not_requested','requested','provisioning','action_required','active'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_requested_number_mode_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_requested_number_mode_check
      check (requested_number_mode is null or requested_number_mode in ('new','keep'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_requested_prefix_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_requested_prefix_check
      check (requested_prefix is null or requested_prefix in ('01','02','03','04','05','09'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_connection_mode_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_connection_mode_check
      check (
        connection_mode is null or connection_mode in (
          'new_number',
          'forward_all',
          'forward_overflow',
          'forward_off_hours',
          'portability'
        )
      );
  end if;
end $$;

comment on column public.telephony_configs.provisioning_status is
  'Customer-facing lifecycle for line activation: not_requested, requested, provisioning, action_required, active.';
comment on column public.telephony_configs.requested_number_mode is
  'new = new AlloClient number, keep = customer keeps their existing public number.';
comment on column public.telephony_configs.connection_mode is
  'Requested routing method for existing number or new_number when a new number is requested.';


-- Explicit Data API privileges for Lovable Cloud authenticated clients.
-- RLS remains responsible for row-level authorization.
grant select, insert, update on table public.telephony_configs to authenticated;
