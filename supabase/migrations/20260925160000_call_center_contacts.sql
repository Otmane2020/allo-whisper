BEGIN;

CREATE TABLE IF NOT EXISTS public.call_center_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  company text NOT NULL DEFAULT '',
  phone text NOT NULL,
  email text,
  source text NOT NULL DEFAULT 'manuel',
  source_store_id uuid REFERENCES public.stores(id) ON DELETE SET NULL,
  source_ref text,
  last_order_ref text,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT call_center_contacts_phone_unique UNIQUE (business_id, phone),
  CONSTRAINT call_center_contacts_phone_format CHECK (phone ~ '^\+[0-9]{10,14}$')
);

CREATE INDEX IF NOT EXISTS call_center_contacts_business_updated_idx
  ON public.call_center_contacts (business_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS call_center_contacts_store_idx
  ON public.call_center_contacts (source_store_id)
  WHERE source_store_id IS NOT NULL;

ALTER TABLE public.call_center_contacts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS call_center_contacts_owner_select ON public.call_center_contacts;
DROP POLICY IF EXISTS call_center_contacts_owner_insert ON public.call_center_contacts;
DROP POLICY IF EXISTS call_center_contacts_owner_update ON public.call_center_contacts;
DROP POLICY IF EXISTS call_center_contacts_owner_delete ON public.call_center_contacts;

CREATE POLICY call_center_contacts_owner_select
ON public.call_center_contacts
FOR SELECT TO authenticated
USING (business_id = (SELECT auth.uid()));

CREATE POLICY call_center_contacts_owner_insert
ON public.call_center_contacts
FOR INSERT TO authenticated
WITH CHECK (business_id = (SELECT auth.uid()));

CREATE POLICY call_center_contacts_owner_update
ON public.call_center_contacts
FOR UPDATE TO authenticated
USING (business_id = (SELECT auth.uid()))
WITH CHECK (business_id = (SELECT auth.uid()));

CREATE POLICY call_center_contacts_owner_delete
ON public.call_center_contacts
FOR DELETE TO authenticated
USING (business_id = (SELECT auth.uid()));

REVOKE ALL ON public.call_center_contacts FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.call_center_contacts TO authenticated;
GRANT ALL ON public.call_center_contacts TO service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
