
-- Workflow de devis Stripe personnalisés, séparé du catalogue public historique.
ALTER TABLE public.onboarding_quote_requests DROP CONSTRAINT IF EXISTS onboarding_quote_requests_status_check;
ALTER TABLE public.onboarding_quote_requests
  ADD CONSTRAINT onboarding_quote_requests_status_check
  CHECK (status IN ('new','reviewing','approved','quoted','accepted','closed'));
ALTER TABLE public.prospection_quote_requests DROP CONSTRAINT IF EXISTS prospection_quote_requests_status_check;
ALTER TABLE public.prospection_quote_requests
  ADD CONSTRAINT prospection_quote_requests_status_check
  CHECK (status IN ('new','reviewing','approved','quoted','accepted','closed'));

CREATE TABLE IF NOT EXISTS public.custom_quote_offers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  module text NOT NULL CHECK (module IN ('standard','prospection')),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  billing_mode text NOT NULL CHECK (billing_mode IN ('month','year','one_time')),
  amount_cents integer NOT NULL CHECK (amount_cents BETWEEN 50 AND 10000000),
  setup_fee_cents integer NOT NULL DEFAULT 0 CHECK (setup_fee_cents BETWEEN 0 AND 10000000),
  currency text NOT NULL DEFAULT 'eur' CHECK (currency='eur'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','paid','cancelled','expired')),
  stripe_checkout_session_id text UNIQUE,
  stripe_customer_id text,
  stripe_subscription_id text,
  checkout_url text,
  expires_at timestamptz,
  notified_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.custom_quote_offers ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.custom_quote_offers FROM anon, authenticated;
CREATE INDEX IF NOT EXISTS custom_quote_offers_customer_idx
 ON public.custom_quote_offers(user_id,module,created_at DESC);
CREATE INDEX IF NOT EXISTS custom_quote_offers_unpaid_idx
 ON public.custom_quote_offers(status,expires_at);

ALTER TABLE public.custom_quote_offers
  ADD COLUMN IF NOT EXISTS included_minutes integer NOT NULL DEFAULT 0 CHECK (included_minutes BETWEEN 0 AND 100000);
ALTER TABLE public.custom_quote_offers
  ADD COLUMN IF NOT EXISTS unlimited_outgoing boolean NOT NULL DEFAULT false;
CREATE UNIQUE INDEX IF NOT EXISTS custom_quote_offers_one_open_idx
 ON public.custom_quote_offers(user_id,module) WHERE status='sent';
