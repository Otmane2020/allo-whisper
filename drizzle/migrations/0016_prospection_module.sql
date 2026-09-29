BEGIN;

CREATE TABLE IF NOT EXISTS public.prospection_workspaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  company_name text NOT NULL DEFAULT '',
  website text,
  industry text,
  agent_name text NOT NULL DEFAULT 'Olivia',
  agent_prompt text,
  status text NOT NULL DEFAULT 'setup',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(owner_id)
);

CREATE TABLE IF NOT EXISTS public.prospection_prospects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  company_name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  website text,
  activity text,
  source text NOT NULL DEFAULT 'manual',
  status text NOT NULL DEFAULT 'new',
  score integer NOT NULL DEFAULT 0,
  notes text,
  last_call_at timestamptz,
  next_action_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prospection_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  name text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  objective text,
  script text,
  daily_limit integer NOT NULL DEFAULT 50,
  calling_hours jsonb NOT NULL DEFAULT '{"weekdays":[1,2,3,4,5],"start":"09:00","end":"18:00"}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prospection_calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  prospect_id uuid REFERENCES public.prospection_prospects(id) ON DELETE SET NULL,
  campaign_id uuid REFERENCES public.prospection_campaigns(id) ON DELETE SET NULL,
  direction text NOT NULL DEFAULT 'outbound',
  status text NOT NULL DEFAULT 'queued',
  disposition text,
  duration_seconds integer NOT NULL DEFAULT 0,
  summary text,
  transcript text,
  recording_url text,
  started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prospection_numbers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'new_number',
  requested_prefix text DEFAULT '01',
  public_number text,
  ovh_forward_number text,
  sip_login text,
  status text NOT NULL DEFAULT 'requested',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workspace_id)
);

CREATE TABLE IF NOT EXISTS public.prospection_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  stripe_customer_id text,
  stripe_subscription_id text,
  plan text NOT NULL DEFAULT 'prospection_start',
  status text NOT NULL DEFAULT 'inactive',
  included_minutes integer NOT NULL DEFAULT 500,
  used_minutes integer NOT NULL DEFAULT 0,
  current_period_end timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(workspace_id)
);

CREATE INDEX IF NOT EXISTS prospection_prospects_workspace_idx ON public.prospection_prospects(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS prospection_prospects_status_idx ON public.prospection_prospects(workspace_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS prospection_calls_workspace_idx ON public.prospection_calls(workspace_id, created_at DESC);
CREATE INDEX IF NOT EXISTS prospection_campaigns_workspace_idx ON public.prospection_campaigns(workspace_id, created_at DESC);

ALTER TABLE public.prospection_workspaces ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_prospects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_numbers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY prospection_workspace_owner ON public.prospection_workspaces
  FOR ALL TO authenticated
  USING (owner_id = auth.uid())
  WITH CHECK (owner_id = auth.uid());

CREATE POLICY prospection_prospects_owner ON public.prospection_prospects
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

CREATE POLICY prospection_campaigns_owner ON public.prospection_campaigns
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

CREATE POLICY prospection_calls_owner ON public.prospection_calls
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

CREATE POLICY prospection_numbers_owner ON public.prospection_numbers
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

CREATE POLICY prospection_subscriptions_owner ON public.prospection_subscriptions
  FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_workspaces TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_prospects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_campaigns TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_calls TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_numbers TO authenticated;
GRANT SELECT ON public.prospection_subscriptions TO authenticated;
GRANT ALL ON public.prospection_workspaces, public.prospection_prospects, public.prospection_campaigns, public.prospection_calls, public.prospection_numbers, public.prospection_subscriptions TO service_role;

COMMIT;
