-- Align Olivia's Deepgram Voice Agent actions with the existing Lovable database.
BEGIN;

ALTER TABLE IF EXISTS public.public_demo_meetings
  ALTER COLUMN email DROP NOT NULL,
  ALTER COLUMN activity DROP NOT NULL,
  ADD COLUMN IF NOT EXISTS scheduled_at timestamptz;

CREATE INDEX IF NOT EXISTS public_demo_meetings_scheduled_at_idx
  ON public.public_demo_meetings (scheduled_at)
  WHERE scheduled_at IS NOT NULL;

ALTER TABLE IF EXISTS public.customer_voice_appointments
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS preferred_date text;

ALTER TABLE IF EXISTS public.customer_voice_appointments
  ALTER COLUMN requested_at DROP NOT NULL;

UPDATE public.customer_voice_appointments
SET preferred_date = COALESCE(preferred_date, requested_at)
WHERE preferred_date IS NULL;

ALTER TABLE IF EXISTS public.voice_learning_events
  ADD COLUMN IF NOT EXISTS tool_name text,
  ADD COLUMN IF NOT EXISTS outcome text;

CREATE INDEX IF NOT EXISTS voice_learning_events_tool_idx
  ON public.voice_learning_events (tool_name, created_at DESC)
  WHERE tool_name IS NOT NULL;

COMMIT;
