CREATE TABLE IF NOT EXISTS public.tts_fixes (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  voice text NOT NULL,
  find text NOT NULL,
  replace text NOT NULL,
  status text NOT NULL DEFAULT 'auto'
    CHECK (status IN ('auto', 'validated', 'disabled')),
  source_sentence text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (voice, find)
);

CREATE TABLE IF NOT EXISTS public.tts_tests (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  voice text NOT NULL,
  sentence text NOT NULL,
  heard text,
  ok boolean NOT NULL,
  fix_id bigint REFERENCES public.tts_fixes(id) ON DELETE SET NULL,
  tries integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (voice, sentence)
);

CREATE INDEX IF NOT EXISTS tts_tests_failed_idx
  ON public.tts_tests (voice)
  WHERE ok = false;

ALTER TABLE public.tts_fixes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tts_tests ENABLE ROW LEVEL SECURITY;

INSERT INTO public.tts_fixes (voice, find, replace, status, source_sentence)
VALUES
  ('aura-2-agathe-fr', 'Allô Client', 'Allô Clian', 'validated', 'Prononciation de la marque AlloClient'),
  ('aura-2-agathe-fr', 'Allo Client', 'Allô Clian', 'validated', 'Prononciation de la marque AlloClient'),
  ('aura-2-hector-fr', 'Allô Client', 'Allô Clian', 'validated', 'Prononciation de la marque AlloClient'),
  ('aura-2-hector-fr', 'Allo Client', 'Allô Clian', 'validated', 'Prononciation de la marque AlloClient')
ON CONFLICT (voice, find)
DO UPDATE SET replace = EXCLUDED.replace, status = EXCLUDED.status;
