BEGIN;

DROP POLICY IF EXISTS prospection_import_jobs_owner ON public.prospection_import_jobs;
CREATE POLICY prospection_import_jobs_owner ON public.prospection_import_jobs
  FOR ALL TO authenticated
  USING (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()))
  WITH CHECK (workspace_id IN (SELECT id FROM public.prospection_workspaces WHERE owner_id = auth.uid()));

GRANT SELECT, INSERT, UPDATE, DELETE ON public.prospection_import_jobs TO authenticated;

CREATE INDEX IF NOT EXISTS prospection_prospects_phone_lookup_idx
  ON public.prospection_prospects(workspace_id, phone)
  WHERE phone IS NOT NULL AND phone <> '';

CREATE INDEX IF NOT EXISTS prospection_prospects_email_lookup_idx
  ON public.prospection_prospects(workspace_id, lower(email))
  WHERE email IS NOT NULL AND email <> '';

COMMIT;
