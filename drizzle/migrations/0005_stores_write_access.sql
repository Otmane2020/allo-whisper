ALTER TABLE public.stores
  ADD COLUMN IF NOT EXISTS access_write boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS api_version text NOT NULL DEFAULT '2026-01';