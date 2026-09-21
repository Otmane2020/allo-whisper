BEGIN;

ALTER TABLE public.sales_prospects
  ADD COLUMN IF NOT EXISTS intent text,
  ADD COLUMN IF NOT EXISTS funnel_stage text NOT NULL DEFAULT 'a_appeler',
  ADD COLUMN IF NOT EXISTS followup_step integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_followup_date date DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS demo_call_consent boolean NOT NULL DEFAULT false;

ALTER TABLE public.sales_prospects
  DROP CONSTRAINT IF EXISTS sales_prospects_intent_check,
  DROP CONSTRAINT IF EXISTS sales_prospects_funnel_stage_check,
  ADD CONSTRAINT sales_prospects_intent_check CHECK (intent IS NULL OR intent IN ('achat','information','reclamation','curiosite','demo','rappel')),
  ADD CONSTRAINT sales_prospects_funnel_stage_check CHECK (funnel_stage IN ('a_appeler','contacte','lien_envoye','test_fait','demo_planifiee','essai','client','pas_interesse','plus_tard'));

UPDATE public.sales_prospects SET funnel_stage = CASE status
  WHEN 'called' THEN 'contacte'
  WHEN 'callback' THEN 'plus_tard'
  WHEN 'converted' THEN 'client'
  WHEN 'do_not_call' THEN 'pas_interesse'
  ELSE funnel_stage END;

CREATE TABLE IF NOT EXISTS public.prospect_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('appel_decroche','appel_non_decroche','sms_envoye','email_envoye','lien_test_envoye','test_fait','demo_planifiee','essai_demarre','signature','objection','refus','relance_faite')),
  intent text CHECK (intent IS NULL OR intent IN ('achat','information','reclamation','curiosite','demo','rappel')),
  note text,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prospect_events_prospect_created_idx ON public.prospect_events(prospect_id, created_at DESC);
CREATE INDEX IF NOT EXISTS prospect_events_type_idx ON public.prospect_events(event_type);
CREATE INDEX IF NOT EXISTS sales_prospects_funnel_today_idx ON public.sales_prospects(funnel_stage, priority, next_followup_date) WHERE do_not_contact = false;

ALTER TABLE public.prospect_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.prospect_events FROM anon, authenticated;
GRANT ALL ON public.prospect_events TO service_role;

CREATE OR REPLACE VIEW public.prospect_funnel_kpis WITH (security_invoker = true) AS
SELECT
  count(*) AS total,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'appel_decroche')) AS joints,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'lien_test_envoye')) AS liens_envoyes,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'test_fait')) AS tests_faits,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'demo_planifiee')) AS demos,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'essai_demarre')) AS essais,
  count(*) FILTER (WHERE EXISTS (SELECT 1 FROM public.prospect_events e WHERE e.prospect_id = p.id AND e.event_type = 'signature')) AS clients
FROM public.sales_prospects p;

REVOKE ALL ON public.prospect_funnel_kpis FROM anon, authenticated;
GRANT SELECT ON public.prospect_funnel_kpis TO service_role;

COMMIT;
