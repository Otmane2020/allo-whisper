BEGIN;
CREATE TABLE IF NOT EXISTS public.sales_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  website text,
  activity text,
  source text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'to_review',
  notes text,
  last_call_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.sales_prospects ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sales_prospects FROM anon, authenticated;
GRANT ALL ON public.sales_prospects TO service_role;
CREATE INDEX IF NOT EXISTS sales_prospects_status_idx ON public.sales_prospects(status, created_at DESC);
COMMIT;
