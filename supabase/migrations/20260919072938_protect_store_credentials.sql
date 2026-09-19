-- Store credentials are server-only. Authenticated clients must never be able
-- to select api_key/api_secret through the public Data API.
REVOKE ALL ON public.stores FROM anon, authenticated;
GRANT ALL ON public.stores TO service_role;
