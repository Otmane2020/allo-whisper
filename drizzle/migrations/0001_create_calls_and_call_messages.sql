CREATE TABLE public.calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_sid TEXT NOT NULL UNIQUE,
  from_number TEXT,
  to_number TEXT,
  direction TEXT NOT NULL DEFAULT 'inbound',
  status TEXT NOT NULL DEFAULT 'en_cours',
  summary TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ended_at TIMESTAMPTZ,
  duration_seconds INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.call_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  call_sid TEXT NOT NULL REFERENCES public.calls(call_sid) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('assistant', 'caller')),
  content TEXT NOT NULL,
  confidence NUMERIC,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX call_messages_call_sid_idx ON public.call_messages (call_sid, created_at);
CREATE INDEX calls_started_at_idx ON public.calls (started_at DESC);

GRANT SELECT ON public.calls TO authenticated;
GRANT ALL ON public.calls TO service_role;
GRANT SELECT ON public.call_messages TO authenticated;
GRANT ALL ON public.call_messages TO service_role;

ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users read calls" ON public.calls
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Authenticated users read call messages" ON public.call_messages
  FOR SELECT TO authenticated USING (true);
