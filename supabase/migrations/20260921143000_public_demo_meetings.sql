BEGIN;
CREATE TABLE IF NOT EXISTS public.public_demo_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  phone text NOT NULL,
  activity text NOT NULL,
  preferred_date text NOT NULL,
  call_id text,
  status text NOT NULL DEFAULT 'requested',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.public_demo_meetings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_demo_meetings FROM anon, authenticated;
GRANT ALL ON public.public_demo_meetings TO service_role;
CREATE INDEX IF NOT EXISTS public_demo_meetings_created_at_idx ON public.public_demo_meetings (created_at DESC);
COMMIT;
