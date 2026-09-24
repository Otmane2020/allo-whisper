-- AlloClient : recharges de minutes et plafonds mensuels
-- Les minutes incluses restent définies par le forfait (30 / 180 / 450).
-- Cette table contient uniquement les recharges payées et validées par Stripe.

CREATE TABLE IF NOT EXISTS public.usage_recharges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  stripe_session_id text NOT NULL UNIQUE,
  pack_id text NOT NULL CHECK (pack_id IN ('pack30', 'pack100', 'pack300')),
  minutes integer NOT NULL CHECK (minutes > 0),
  amount_cents integer NOT NULL CHECK (amount_cents >= 0),
  period_start date NOT NULL,
  purchased_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS usage_recharges_user_period_idx
  ON public.usage_recharges (user_id, period_start DESC);

GRANT SELECT ON public.usage_recharges TO authenticated;
GRANT ALL ON public.usage_recharges TO service_role;

ALTER TABLE public.usage_recharges ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Owner can read own usage recharges" ON public.usage_recharges;
CREATE POLICY "Owner can read own usage recharges"
ON public.usage_recharges
FOR SELECT
TO authenticated
USING ((select auth.uid()) = user_id);
