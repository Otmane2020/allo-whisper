-- Journal des appels de démo publique (bouton « Je teste l'IA » de la
-- landing page) et marquage superadmin sur les profils. Table interne :
-- aucune policy pour anon/authenticated, uniquement le client service-role
-- utilisé par les fonctions serveur (mêmes conventions que
-- 20260919072938_protect_store_credentials.sql).
BEGIN;

CREATE TABLE IF NOT EXISTS public.public_demo_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone text NOT NULL,
  ip text NOT NULL,
  status text NOT NULL,
  message text NOT NULL,
  requested_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.public_demo_calls ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_demo_calls FROM anon, authenticated;
GRANT ALL ON public.public_demo_calls TO service_role;

CREATE INDEX IF NOT EXISTS public_demo_calls_requested_at_idx
  ON public.public_demo_calls (requested_at DESC);

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_superadmin boolean NOT NULL DEFAULT false;

COMMIT;
