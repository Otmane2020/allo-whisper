ALTER TABLE public.telephony_configs
  ADD COLUMN IF NOT EXISTS voicemail_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS voicemail_max_seconds integer NOT NULL DEFAULT 120;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'telephony_configs_voicemail_max_seconds_check'
  ) THEN
    ALTER TABLE public.telephony_configs
      ADD CONSTRAINT telephony_configs_voicemail_max_seconds_check
      CHECK (voicemail_max_seconds IN (30, 60, 120, 180));
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS public.voicemail_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  call_sid text NOT NULL REFERENCES public.calls(call_sid) ON DELETE CASCADE,
  caller_number text,
  recording_path text NOT NULL,
  duration_seconds integer NOT NULL DEFAULT 0 CHECK (duration_seconds >= 0 AND duration_seconds <= 180),
  transcript text,
  listened_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (call_sid)
);

GRANT SELECT, UPDATE, DELETE ON public.voicemail_messages TO authenticated;
GRANT ALL ON public.voicemail_messages TO service_role;
ALTER TABLE public.voicemail_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owners read voicemail"
ON public.voicemail_messages FOR SELECT TO authenticated
USING (business_id = (SELECT auth.uid()));

CREATE POLICY "Owners mark voicemail listened"
ON public.voicemail_messages FOR UPDATE TO authenticated
USING (business_id = (SELECT auth.uid()))
WITH CHECK (business_id = (SELECT auth.uid()));

CREATE POLICY "Owners delete voicemail"
ON public.voicemail_messages FOR DELETE TO authenticated
USING (business_id = (SELECT auth.uid()));

CREATE POLICY "Owners read voicemail recordings"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'voicemail-recordings' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

CREATE POLICY "Owners delete voicemail recordings"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'voicemail-recordings' AND (storage.foldername(name))[1] = (SELECT auth.uid())::text);

COMMENT ON TABLE public.voicemail_messages IS 'Private voicemail recordings captured by the external voice gateway.';