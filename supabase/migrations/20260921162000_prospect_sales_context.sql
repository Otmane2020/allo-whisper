BEGIN;
ALTER TABLE public.sales_prospects
  ADD COLUMN IF NOT EXISTS context text,
  ADD COLUMN IF NOT EXISTS pitch text,
  ADD COLUMN IF NOT EXISTS opening_line text,
  ADD COLUMN IF NOT EXISTS likely_objection text,
  ADD COLUMN IF NOT EXISTS objection_response text,
  ADD COLUMN IF NOT EXISTS cta text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS zone text,
  ADD COLUMN IF NOT EXISTS maps_url text;

UPDATE public.sales_prospects
SET context = COALESCE(context, notes),
    pitch = COALESCE(pitch, 'AlloClient répond aux appels manqués, qualifie les demandes, prend les messages et transfère les cas humains.'),
    opening_line = COALESCE(opening_line, 'Bonjour, je vous appelle rapidement : combien d’appels manquez-vous quand vous êtes avec un client ou fermé ?'),
    likely_objection = COALESCE(likely_objection, 'Je préfère parler à un humain.'),
    objection_response = COALESCE(objection_response, 'L’IA intervient seulement quand vous ne pouvez pas décrocher et peut transférer ou prendre un message.'),
    cta = COALESCE(cta, 'Proposer une démonstration de 15 minutes et un test gratuit.');
COMMIT;
