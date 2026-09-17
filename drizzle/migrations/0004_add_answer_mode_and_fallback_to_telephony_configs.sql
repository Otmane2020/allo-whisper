ALTER TABLE public.telephony_configs
  ADD COLUMN IF NOT EXISTS answer_mode text NOT NULL DEFAULT 'always'
    CHECK (answer_mode IN ('always', 'overflow', 'off_hours')),
  ADD COLUMN IF NOT EXISTS overflow_seconds integer NOT NULL DEFAULT 20
    CHECK (overflow_seconds BETWEEN 5 AND 120),
  ADD COLUMN IF NOT EXISTS fallback_number text;