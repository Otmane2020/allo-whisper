BEGIN;

ALTER TABLE public.prospection_prospects
  ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'normal',
  ADD COLUMN IF NOT EXISTS owner_label text,
  ADD COLUMN IF NOT EXISTS opted_out_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;

ALTER TABLE public.prospection_campaigns
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Europe/Paris',
  ADD COLUMN IF NOT EXISTS retry_limit integer NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS retry_delay_minutes integer NOT NULL DEFAULT 1440,
  ADD COLUMN IF NOT EXISTS voicemail_action text NOT NULL DEFAULT 'retry',
  ADD COLUMN IF NOT EXISTS audience_filter jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS completed_at timestamptz;

CREATE TABLE IF NOT EXISTS public.prospection_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  prospect_id uuid REFERENCES public.prospection_prospects(id) ON DELETE CASCADE,
  call_id uuid REFERENCES public.prospection_calls(id) ON DELETE SET NULL,
  type text NOT NULL DEFAULT 'call',
  title text NOT NULL,
  note text,
  due_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open',
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prospection_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  prospect_id uuid REFERENCES public.prospection_prospects(id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES public.prospection_campaigns(id) ON DELETE SET NULL,
  call_id uuid REFERENCES public.prospection_calls(id) ON DELETE SET NULL,
  event_type text NOT NULL,
  title text NOT NULL,
  detail text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prospection_campaign_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  campaign_id uuid NOT NULL REFERENCES public.prospection_campaigns(id) ON DELETE CASCADE,
  prospect_id uuid NOT NULL REFERENCES public.prospection_prospects(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued',
  attempts integer NOT NULL DEFAULT 0,
  last_attempt_at timestamptz,
  next_attempt_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(campaign_id, prospect_id)
);

CREATE TABLE IF NOT EXISTS public.prospection_import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id uuid NOT NULL REFERENCES public.prospection_workspaces(id) ON DELETE CASCADE,
  file_name text NOT NULL,
  total_rows integer NOT NULL DEFAULT 0,
  imported_rows integer NOT NULL DEFAULT 0,
  updated_rows integer NOT NULL DEFAULT 0,
  duplicate_rows integer NOT NULL DEFAULT 0,
  invalid_rows integer NOT NULL DEFAULT 0,
  duplicate_mode text NOT NULL DEFAULT 'skip',
  status text NOT NULL DEFAULT 'completed',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS prospection_tasks_workspace_due_idx ON public.prospection_tasks(workspace_id, status, due_at);
CREATE INDEX IF NOT EXISTS prospection_events_prospect_idx ON public.prospection_events(workspace_id, prospect_id, created_at DESC);
CREATE INDEX IF NOT EXISTS prospection_campaign_members_campaign_idx ON public.prospection_campaign_members(campaign_id, status, next_attempt_at);
CREATE INDEX IF NOT EXISTS prospection_import_jobs_workspace_idx ON public.prospection_import_jobs(workspace_id, created_at DESC);

ALTER TABLE public.prospection_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_campaign_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prospection_import_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS prospection_tasks_owner ON public.prospection_tasks;
CREATE POLICY prospection_tasks_owner ON public.prospection_tasks
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS prospection_events_owner ON public.prospection_events;
CREATE POLICY prospection_events_owner ON public.prospection_events
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS prospection_campaign_members_owner ON public.prospection_campaign_members;
CREATE POLICY prospection_campaign_members_owner ON public.prospection_campaign_members
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

DROP POLICY IF EXISTS prospection_import_jobs_owner ON public.prospection_import_jobs;
CREATE POLICY prospection_import_jobs_owner ON public.prospection_import_jobs
  FOR SELECT TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_tasks TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_campaign_members TO authenticated;
GRANT SELECT ON public.prospection_import_jobs TO authenticated;
GRANT ALL ON public.prospection_tasks, public.prospection_events, public.prospection_campaign_members, public.prospection_import_jobs TO service_role;

COMMIT;
