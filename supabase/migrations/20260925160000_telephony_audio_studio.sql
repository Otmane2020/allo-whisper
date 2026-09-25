-- Studio sonore téléphonique : fond musical d'accueil et mixage de l'attente.
alter table public.telephony_configs
  add column if not exists greeting_music_type text not null default 'none',
  add column if not exists greeting_music_library_id text not null default 'douceur',
  add column if not exists greeting_music_volume numeric not null default 0.18,
  add column if not exists hold_mix_mode text not null default 'message_over_music',
  add column if not exists hold_message_repeat_seconds integer not null default 0;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_greeting_music_type_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_greeting_music_type_check
      check (greeting_music_type in ('none','library'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_greeting_music_volume_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_greeting_music_volume_check
      check (greeting_music_volume >= 0 and greeting_music_volume <= 1);
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_hold_mix_mode_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_hold_mix_mode_check
      check (hold_mix_mode in ('message_over_music','message_then_music','music_only','message_only'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'telephony_configs_hold_message_repeat_seconds_check'
  ) then
    alter table public.telephony_configs
      add constraint telephony_configs_hold_message_repeat_seconds_check
      check (hold_message_repeat_seconds in (0,15,30,60));
  end if;
end $$;

comment on column public.telephony_configs.greeting_music_type is
  'Fond musical du message d accueil : none ou library.';
comment on column public.telephony_configs.hold_mix_mode is
  'Rendu de l attente : message sur musique, message puis musique, musique seule ou message seul.';
comment on column public.telephony_configs.hold_message_repeat_seconds is
  'Intervalle de répétition du message pendant l attente, 0 désactive la répétition.';
