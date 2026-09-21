BEGIN;
ALTER TABLE public.sales_prospects
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS zone text,
  ADD COLUMN IF NOT EXISTS maps_url text,
  ADD COLUMN IF NOT EXISTS platform text NOT NULL DEFAULT 'aucun',
  ADD COLUMN IF NOT EXISTS e_shop boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'C',
  ADD COLUMN IF NOT EXISTS last_action text,
  ADD COLUMN IF NOT EXISTS next_follow_up_at timestamptz,
  ADD COLUMN IF NOT EXISTS call_result text,
  ADD COLUMN IF NOT EXISTS objection_received text,
  ADD COLUMN IF NOT EXISTS ai_test_done boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS do_not_contact boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS phone_pitch text,
  ADD COLUMN IF NOT EXISTS argument_1 text,
  ADD COLUMN IF NOT EXISTS argument_2 text,
  ADD COLUMN IF NOT EXISTS followup_sms text,
  ADD COLUMN IF NOT EXISTS email_subject text,
  ADD COLUMN IF NOT EXISTS email_body text,
  ADD COLUMN IF NOT EXISTS likely_objection text,
  ADD COLUMN IF NOT EXISTS objection_response text;
CREATE INDEX IF NOT EXISTS sales_prospects_followup_idx ON public.sales_prospects(next_follow_up_at);
COMMIT;
