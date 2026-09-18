BEGIN;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE SCHEMA IF NOT EXISTS store_sync_private;
REVOKE ALL ON SCHEMA store_sync_private FROM PUBLIC, anon, authenticated;
CREATE TABLE public.store_sync_states (
 store_id uuid PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
 user_id uuid NOT NULL REFERENCES auth.users(id), phase text NOT NULL DEFAULT 'products',
 cursor_value text, run_id uuid NOT NULL DEFAULT gen_random_uuid(),
 status text NOT NULL DEFAULT 'pending', counts jsonb NOT NULL DEFAULT '{"products":0,"orders":0,"pages":0}',
 last_synced_at timestamptz, next_run_at timestamptz NOT NULL DEFAULT now(),
 lease_id uuid, lease_until timestamptz, last_error text,
 CHECK (phase IN ('products','orders','pages')), CHECK (status IN ('pending','running','complete','error'))
);
ALTER TABLE public.store_sync_states ENABLE ROW LEVEL SECURITY;
CREATE POLICY sync_owner ON public.store_sync_states FOR SELECT TO authenticated USING (user_id=(SELECT auth.uid()));
REVOKE ALL ON public.store_sync_states FROM anon, authenticated;
GRANT SELECT ON public.store_sync_states TO authenticated;
GRANT ALL ON public.store_sync_states TO service_role;
ALTER TABLE public.voice_products ADD COLUMN source_store_id uuid REFERENCES public.stores(id) ON DELETE CASCADE, ADD COLUMN sync_run_id uuid;
ALTER TABLE public.voice_orders ADD COLUMN source_store_id uuid REFERENCES public.stores(id) ON DELETE CASCADE, ADD COLUMN sync_run_id uuid;
CREATE TABLE public.voice_pages (
 business_id uuid NOT NULL REFERENCES auth.users(id), id text NOT NULL,
 source_store_id uuid NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
 title text NOT NULL, body text NOT NULL, sync_run_id uuid NOT NULL, updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(business_id,id)
);
ALTER TABLE public.voice_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY pages_owner ON public.voice_pages FOR SELECT TO authenticated USING(business_id=(SELECT auth.uid()));
REVOKE ALL ON public.voice_pages FROM anon,authenticated;
GRANT SELECT ON public.voice_pages TO authenticated;
GRANT ALL ON public.voice_pages TO service_role;
CREATE INDEX voice_products_store ON public.voice_products(source_store_id);
CREATE INDEX voice_orders_store ON public.voice_orders(source_store_id);
CREATE INDEX voice_pages_store ON public.voice_pages(source_store_id);
CREATE INDEX sync_due ON public.store_sync_states(next_run_at,lease_until);

CREATE FUNCTION public.claim_store_sync(p_store uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE state public.store_sync_states; lease uuid:=gen_random_uuid();
BEGIN
 INSERT INTO public.store_sync_states(store_id,user_id)
 SELECT id,user_id FROM public.stores WHERE platform='shopify' AND status='connected'
 ON CONFLICT(store_id) DO NOTHING;
 SELECT ss.* INTO state FROM public.store_sync_states ss JOIN public.stores s ON s.id=ss.store_id
 WHERE s.platform='shopify' AND s.status='connected' AND (p_store IS NULL OR ss.store_id=p_store)
 AND ss.next_run_at<=now() AND (ss.lease_until IS NULL OR ss.lease_until<now())
 ORDER BY ss.next_run_at LIMIT 1 FOR UPDATE OF ss SKIP LOCKED;
 IF state.store_id IS NULL THEN RETURN NULL; END IF;
 IF state.status='complete' THEN
  state.phase:='products'; state.cursor_value:=NULL; state.run_id:=gen_random_uuid(); state.counts:='{"products":0,"orders":0,"pages":0}';
 END IF;
 UPDATE public.store_sync_states SET phase=state.phase,cursor_value=state.cursor_value,run_id=state.run_id,counts=state.counts,
 status='running',lease_id=lease,lease_until=now()+interval '2 minutes',last_error=NULL WHERE store_id=state.store_id;
 RETURN to_jsonb(state)||jsonb_build_object('lease_id',lease);
END $$;
REVOKE ALL ON FUNCTION public.claim_store_sync(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_store_sync(uuid) TO service_role;

CREATE FUNCTION public.apply_store_sync(p_store uuid,p_lease uuid,p_rows jsonb,p_cursor text,p_more boolean,p_next text)
RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE state public.store_sync_states; row jsonb;
BEGIN
 SELECT * INTO state FROM public.store_sync_states WHERE store_id=p_store AND lease_id=p_lease FOR UPDATE;
 IF state.store_id IS NULL THEN RETURN false; END IF;
 IF jsonb_typeof(p_rows)<>'array' OR jsonb_array_length(p_rows)>100 THEN RAISE EXCEPTION 'Lot invalide'; END IF;
 FOR row IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  IF state.phase='products' THEN
   INSERT INTO public.voice_products(business_id,id,title,category,description,attributes,price,currency,stock,source_store_id,sync_run_id)
   VALUES(state.user_id,row->>'id',row->>'title',row->>'category',row->>'description',row->'attributes',(row->>'price')::numeric,row->>'currency',(row->>'stock')::integer,p_store,state.run_id)
   ON CONFLICT(business_id,id) DO UPDATE SET title=EXCLUDED.title,category=EXCLUDED.category,description=EXCLUDED.description,attributes=EXCLUDED.attributes,price=EXCLUDED.price,currency=EXCLUDED.currency,stock=EXCLUDED.stock,source_store_id=p_store,sync_run_id=state.run_id,updated_at=now();
  ELSIF state.phase='orders' THEN
   IF EXISTS(SELECT 1 FROM public.voice_orders WHERE business_id=state.user_id AND reference=row->>'reference' AND source_store_id IS NOT NULL AND source_store_id<>p_store) THEN
    RAISE EXCEPTION 'Référence ambiguë entre boutiques';
   END IF;
   INSERT INTO public.voice_orders(business_id,reference,identity_hash,status,source_store_id,sync_run_id)
   VALUES(state.user_id,row->>'reference',row->>'identity_hash',row->>'status',p_store,state.run_id)
   ON CONFLICT(business_id,reference) DO UPDATE SET identity_hash=EXCLUDED.identity_hash,status=EXCLUDED.status,source_store_id=p_store,sync_run_id=state.run_id,updated_at=now();
  ELSE
   INSERT INTO public.voice_pages(business_id,id,source_store_id,title,body,sync_run_id)
   VALUES(state.user_id,row->>'id',p_store,row->>'title',row->>'body',state.run_id)
   ON CONFLICT(business_id,id) DO UPDATE SET title=EXCLUDED.title,body=EXCLUDED.body,sync_run_id=state.run_id,updated_at=now();
  END IF;
 END LOOP;
 IF NOT p_more THEN
  IF state.phase='products' THEN DELETE FROM public.voice_products WHERE source_store_id=p_store AND business_id=state.user_id AND sync_run_id IS DISTINCT FROM state.run_id;
  ELSIF state.phase='orders' THEN DELETE FROM public.voice_orders WHERE source_store_id=p_store AND business_id=state.user_id AND sync_run_id IS DISTINCT FROM state.run_id;
  ELSE DELETE FROM public.voice_pages WHERE source_store_id=p_store AND business_id=state.user_id AND sync_run_id IS DISTINCT FROM state.run_id; END IF;
 END IF;
 UPDATE public.store_sync_states SET
 counts=jsonb_set(counts,ARRAY[state.phase],to_jsonb(COALESCE((counts->>state.phase)::int,0)+jsonb_array_length(p_rows))),
 phase=CASE WHEN p_more OR p_next IS NULL THEN state.phase ELSE p_next END,
 cursor_value=CASE WHEN p_more THEN p_cursor ELSE NULL END,
 status=CASE WHEN NOT p_more AND p_next IS NULL THEN 'complete' ELSE 'pending' END,
 last_synced_at=CASE WHEN NOT p_more AND p_next IS NULL THEN now() ELSE last_synced_at END,
 next_run_at=CASE WHEN NOT p_more AND p_next IS NULL THEN now()+interval '15 minutes' ELSE now() END,
 lease_id=NULL,lease_until=NULL,last_error=NULL WHERE store_id=p_store;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.apply_store_sync(uuid,uuid,jsonb,text,boolean,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.apply_store_sync(uuid,uuid,jsonb,text,boolean,text) TO service_role;

CREATE FUNCTION store_sync_private.tick() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE token text;
BEGIN
 SELECT decrypted_secret INTO token FROM vault.decrypted_secrets WHERE name='alloclient_store_sync_token';
 IF token IS NOT NULL THEN
  PERFORM net.http_post(url:='https://alloclient.fr/api/public/store-sync',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||token),body:='{}'::jsonb,timeout_milliseconds:=55000);
 END IF;
END $$;
REVOKE ALL ON FUNCTION store_sync_private.tick() FROM PUBLIC,anon,authenticated;
CREATE FUNCTION store_sync_private.configure(p_secret text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE secret_id uuid;
BEGIN
 IF length(p_secret)<16 THEN RAISE EXCEPTION 'Secret invalide'; END IF;
 SELECT id INTO secret_id FROM vault.secrets WHERE name='alloclient_store_sync_token';
 IF secret_id IS NULL THEN PERFORM vault.create_secret(p_secret,'alloclient_store_sync_token');
 ELSE PERFORM vault.update_secret(secret_id,p_secret); END IF;
 PERFORM cron.schedule('alloclient-store-sync','* * * * *','select store_sync_private.tick();');
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION store_sync_private.configure(text) FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA store_sync_private TO service_role;
GRANT EXECUTE ON FUNCTION store_sync_private.configure(text) TO service_role;
CREATE FUNCTION public.configure_store_sync(p_secret text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT store_sync_private.configure(p_secret); $$;
REVOKE ALL ON FUNCTION public.configure_store_sync(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.configure_store_sync(text) TO service_role;
ALTER FUNCTION public.voice_tool(uuid,text,text,jsonb) RENAME TO voice_tool_base;
CREATE FUNCTION public.voice_tool(p_business uuid,p_call text,p_name text,p_args jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF p_name<>'search_pages' THEN RETURN public.voice_tool_base(p_business,p_call,p_name,p_args); END IF;
 IF NOT EXISTS(SELECT 1 FROM public.calls WHERE call_sid=p_call AND business_id=p_business) THEN RAISE EXCEPTION 'Appel inconnu'; END IF;
 SELECT COALESCE(jsonb_agg(to_jsonb(r)),'[]'::jsonb) INTO result FROM (
  SELECT title,left(body,3000) AS content,updated_at FROM public.voice_pages p WHERE business_id=p_business
  AND EXISTS(SELECT 1 FROM public.stores s WHERE s.id=p.source_store_id AND s.user_id=p_business AND s.access_pages)
  AND to_tsvector('french',title||' '||body) @@ plainto_tsquery('french',p_args->>'query') LIMIT 3
 ) r;
 INSERT INTO public.call_tool_events(business_id,call_sid,tool,result) VALUES(p_business,p_call,p_name,result);
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.voice_tool(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.voice_tool(uuid,text,text,jsonb) TO service_role;
CREATE OR REPLACE FUNCTION public.voice_tool_base(p_business uuid, p_call text, p_name text, p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result jsonb; callback_id uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.calls WHERE call_sid=p_call AND business_id=p_business) THEN
   RAISE EXCEPTION 'Appel inconnu pour cette entreprise';
 END IF;
 IF p_name='search_catalog' THEN
  SELECT COALESCE(jsonb_agg(to_jsonb(r)-'business_id'),'[]'::jsonb) INTO result FROM (
   SELECT * FROM public.voice_products WHERE business_id=p_business AND (source_store_id IS NULL OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=source_store_id AND s.user_id=p_business AND s.access_products)) AND EXISTS (
    SELECT 1 FROM regexp_split_to_table(lower(p_args->>'query'), '\s+') term
    WHERE length(term)>2 AND term NOT IN ('bonjour','vous','pour','avec','cherche','produit','avez','votre','voudrais','est','une','des','les','que','qui')
    AND lower(title||' '||category||' '||description||' '||attributes::text) LIKE '%'||replace(replace(term,'%','\%'),'_','\_')||'%'
   ) ORDER BY updated_at DESC LIMIT LEAST(5,GREATEST(1,COALESCE((p_args->>'limit')::int,5)))
  ) r;
 ELSIF p_name IN ('get_product','check_stock') THEN
  SELECT to_jsonb(p)-'business_id' INTO result FROM public.voice_products p WHERE business_id=p_business AND id=p_args->>'product_id' AND (source_store_id IS NULL OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=source_store_id AND s.user_id=p_business AND s.access_products));
  result := COALESCE(result,'{"found":false}'::jsonb);
 ELSIF p_name='get_order_status' THEN
  SELECT jsonb_build_object('verified',true,'reference',reference,'status',status,'delivery_estimate',delivery_estimate,'updated_at',updated_at)
   INTO result FROM public.voice_orders WHERE business_id=p_business AND reference IN (p_args->>'order_number','#'||ltrim(p_args->>'order_number','#')) AND (source_store_id IS NULL OR EXISTS(SELECT 1 FROM public.stores s WHERE s.id=source_store_id AND s.user_id=p_business AND s.access_orders)) AND identity_hash=p_args->>'identity_hash';
  result := COALESCE(result,'{"verified":false,"message":"Commande introuvable ou identité non vérifiée."}'::jsonb);
 ELSIF p_name='create_callback_request' THEN
  INSERT INTO public.callback_requests(business_id,call_sid,name,phone,reason)
   VALUES(p_business,p_call,p_args->>'name',p_args->>'phone',p_args->>'reason')
   ON CONFLICT(call_sid,phone) DO UPDATE SET reason=EXCLUDED.reason RETURNING id INTO callback_id;
  result := jsonb_build_object('saved',true,'request_id',callback_id,'message','Demande enregistrée, aucun horaire de rappel garanti.');
 ELSE RAISE EXCEPTION 'Outil non autorisé';
 END IF;
 INSERT INTO public.call_tool_events(business_id,call_sid,tool,result) VALUES(p_business,p_call,p_name,result);
 RETURN result;
END $$;
COMMIT;
