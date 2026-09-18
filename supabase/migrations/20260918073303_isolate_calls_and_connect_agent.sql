BEGIN;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS agent_settings jsonb NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated users read calls" ON public.calls;
DROP POLICY IF EXISTS "Authenticated users read call messages" ON public.call_messages;
DROP POLICY IF EXISTS calls_owner_select ON public.calls;
DROP POLICY IF EXISTS call_messages_owner_select ON public.call_messages;
CREATE POLICY calls_owner_select ON public.calls FOR SELECT TO authenticated
USING (business_id = (SELECT auth.uid()));
CREATE POLICY call_messages_owner_select ON public.call_messages FOR SELECT TO authenticated
USING (EXISTS (SELECT 1 FROM public.calls c WHERE c.call_sid = call_messages.call_sid AND c.business_id = (SELECT auth.uid())));
COMMIT;
