-- pg_net's extension-owned queue cannot be hardened by the hosted postgres role.
-- Never put the shared telephony secret in that queue. Use a purpose-scoped, single-use nonce instead.
CREATE TABLE store_sync_private.worker_tokens (
 token_hash text PRIMARY KEY, expires_at timestamptz NOT NULL
);
ALTER TABLE store_sync_private.worker_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON store_sync_private.worker_tokens FROM PUBLIC,anon,authenticated;
GRANT ALL ON store_sync_private.worker_tokens TO service_role;
CREATE FUNCTION public.consume_store_sync_token(p_token text) RETURNS boolean
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE consumed text;
BEGIN
 DELETE FROM store_sync_private.worker_tokens
 WHERE token_hash=encode(sha256(convert_to(p_token,'UTF8')),'hex') AND expires_at>now()
 RETURNING token_hash INTO consumed;
 RETURN consumed IS NOT NULL;
END $$;
REVOKE ALL ON FUNCTION public.consume_store_sync_token(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_store_sync_token(text) TO service_role;
CREATE OR REPLACE FUNCTION store_sync_private.tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE nonce text;
BEGIN
 DELETE FROM store_sync_private.worker_tokens WHERE expires_at<=now();
 nonce:=replace(gen_random_uuid()::text||gen_random_uuid()::text||gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 INSERT INTO store_sync_private.worker_tokens(token_hash,expires_at)
 VALUES(encode(sha256(convert_to(nonce,'UTF8')),'hex'),now()+interval '2 minutes');
 PERFORM net.http_post(url:='https://alloclient.fr/api/public/store-sync',
 headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||nonce),body:='{}'::jsonb,timeout_milliseconds:=55000);
END $$;
REVOKE ALL ON FUNCTION store_sync_private.tick() FROM PUBLIC,anon,authenticated;
