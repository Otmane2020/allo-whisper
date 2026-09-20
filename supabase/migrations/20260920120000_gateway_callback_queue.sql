BEGIN;

CREATE TABLE public.gateway_callback_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_phone text NOT NULL CHECK (target_phone ~ '^\+33[1-9][0-9]{8}$'),
  line_phone text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  claimed_at timestamptz,
  completed_at timestamptz
);

CREATE INDEX gateway_callback_jobs_pending_idx
  ON public.gateway_callback_jobs (line_phone, created_at)
  WHERE status = 'pending';

ALTER TABLE public.gateway_callback_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.gateway_callback_jobs FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.gateway_callback_jobs TO service_role;

CREATE FUNCTION public.claim_gateway_callback(p_line_phone text)
RETURNS SETOF public.gateway_callback_jobs
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE selected_id uuid;
BEGIN
  SELECT id INTO selected_id
  FROM public.gateway_callback_jobs
  WHERE status = 'pending'
    AND right(regexp_replace(line_phone, '[^0-9]', '', 'g'), 9)
      = right(regexp_replace(p_line_phone, '[^0-9]', '', 'g'), 9)
    AND created_at > now() - interval '10 minutes'
  ORDER BY created_at
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  IF selected_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  UPDATE public.gateway_callback_jobs
  SET status = 'processing', claimed_at = now()
  WHERE id = selected_id
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.claim_gateway_callback(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_gateway_callback(text) TO service_role;

COMMIT;
