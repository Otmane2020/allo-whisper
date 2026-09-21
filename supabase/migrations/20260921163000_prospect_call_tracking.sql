BEGIN;
ALTER TABLE public.sales_prospects
  ADD COLUMN IF NOT EXISTS call_count integer NOT NULL DEFAULT 0;
COMMIT;
