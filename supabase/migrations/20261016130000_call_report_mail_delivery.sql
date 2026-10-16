BEGIN;

-- Preferences owned by each AlloClient business. Only server-side service-role
-- handlers may read recipient emails or update the delivery queue.
CREATE TABLE IF NOT EXISTS public.call_report_mail_settings (
  business_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'off'
    CHECK (mode IN ('off', 'per_call', 'daily')),
  recipients text[] NOT NULL DEFAULT '{}',
  daily_hour integer NOT NULL DEFAULT 8 CHECK (daily_hour BETWEEN 0 AND 23),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_mail_recipient_count CHECK (cardinality(recipients) <= 6)
);

CREATE TABLE IF NOT EXISTS public.call_report_mail_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  delivery_key text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('per_call', 'daily')),
  call_sid text,
  report_day date,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT report_mail_unique UNIQUE (business_id, delivery_key),
  CONSTRAINT report_mail_job_shape CHECK (
    (kind = 'per_call' AND call_sid IS NOT NULL AND report_day IS NULL)
    OR (kind = 'daily' AND report_day IS NOT NULL AND call_sid IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS call_report_mail_due_idx
  ON public.call_report_mail_jobs (status, next_attempt_at, created_at)
  WHERE status IN ('pending','processing');

CREATE INDEX IF NOT EXISTS call_report_mail_business_idx
  ON public.call_report_mail_jobs (business_id, created_at DESC);

ALTER TABLE public.call_report_mail_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_report_mail_jobs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.call_report_mail_settings, public.call_report_mail_jobs
  FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.call_report_mail_settings, public.call_report_mail_jobs TO service_role;

-- Claim jobs atomically, so parallel ticks and a restarted gateway cannot
-- send the same job concurrently. A timed-out processing lease can be retried.
CREATE OR REPLACE FUNCTION public.claim_call_report_mail_jobs(p_limit integer DEFAULT 20)
RETURNS TABLE (
  id uuid, business_id uuid, delivery_key text, kind text,
  call_sid text, report_day date, attempts integer
)
LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  WITH selected AS (
    SELECT j.id
    FROM public.call_report_mail_jobs AS j
    WHERE j.attempts < 5
      AND (
        (j.status = 'pending' AND j.next_attempt_at <= now())
        OR (j.status = 'processing' AND j.updated_at < now() - interval '15 minutes')
      )
    ORDER BY j.created_at
    FOR UPDATE SKIP LOCKED
    LIMIT LEAST(GREATEST(p_limit, 1), 30)
  ), claimed AS (
    UPDATE public.call_report_mail_jobs AS j
    SET status = 'processing', attempts = j.attempts + 1, updated_at = now()
    FROM selected
    WHERE j.id = selected.id
    RETURNING j.*
  )
  SELECT claimed.id, claimed.business_id, claimed.delivery_key,
         claimed.kind, claimed.call_sid, claimed.report_day, claimed.attempts
  FROM claimed;
$$;

REVOKE ALL ON FUNCTION public.claim_call_report_mail_jobs(integer)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_call_report_mail_jobs(integer) TO service_role;

COMMIT;
