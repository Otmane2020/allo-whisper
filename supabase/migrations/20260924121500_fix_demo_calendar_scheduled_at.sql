-- Add the canonical timestamp used by the Ben demo calendar.
-- Existing deployments stored the chosen slot in preferred_date (text).
alter table if exists public.public_demo_meetings
  add column if not exists scheduled_at timestamptz;

update public.public_demo_meetings
set scheduled_at = preferred_date::timestamptz
where scheduled_at is null
  and preferred_date is not null
  and preferred_date ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}';

create index if not exists public_demo_meetings_scheduled_at_idx
  on public.public_demo_meetings(scheduled_at)
  where scheduled_at is not null;
