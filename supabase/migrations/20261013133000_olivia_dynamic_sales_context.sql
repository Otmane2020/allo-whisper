-- Source de contexte commercial de la voix Olivia, indépendante de la configuration SIP OVH.
CREATE TABLE IF NOT EXISTS public.olivia_sales_context (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id=1),
  product_summary text NOT NULL DEFAULT 'AlloClient est un standard téléphonique avec intelligence artificielle pour les entreprises. Il répond aux appels et peut traiter des demandes courantes selon les intégrations réellement configurées.',
  features text NOT NULL DEFAULT 'Accueil téléphonique, qualification des demandes, transfert humain, demandes de rappel et intégrations selon les offres et la configuration du client.',
  faq text NOT NULL DEFAULT '',
  objections text NOT NULL DEFAULT '',
  language_instructions text NOT NULL DEFAULT 'Français naturel et grammatical. Questions simples. Dire Allô Client en deux mots. Préférer « Quel est votre prénom ? » à « pouvez-vous me donner votre prénom ? ».',
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.olivia_sales_context ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.olivia_sales_context FROM anon, authenticated;
INSERT INTO public.olivia_sales_context (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Synthèses générées uniquement à la demande par un superadmin.
CREATE TABLE IF NOT EXISTS public.olivia_call_reports (
  call_sid text PRIMARY KEY,
  prospect_id uuid NOT NULL REFERENCES public.sales_prospects(id) ON DELETE CASCADE,
  summary text NOT NULL,
  model text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS olivia_call_reports_prospect_id_idx
 ON public.olivia_call_reports (prospect_id, created_at DESC);
ALTER TABLE public.olivia_call_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.olivia_call_reports FROM anon, authenticated;
