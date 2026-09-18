BEGIN;
CREATE TABLE public.voice_products (
 id text NOT NULL, business_id uuid NOT NULL REFERENCES auth.users(id), title text NOT NULL,
 category text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', attributes jsonb NOT NULL DEFAULT '{}',
 price numeric CHECK(price >= 0), currency text NOT NULL DEFAULT 'EUR', stock integer CHECK(stock >= 0),
 updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(business_id,id)
);
CREATE TABLE public.voice_orders (
 business_id uuid NOT NULL REFERENCES auth.users(id), reference text NOT NULL, identity_hash text NOT NULL,
 status text NOT NULL, delivery_estimate text, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(business_id,reference)
);
CREATE TABLE public.callback_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES auth.users(id),
 call_sid text NOT NULL REFERENCES public.calls(call_sid), name text NOT NULL, phone text NOT NULL, reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(call_sid,phone)
);
CREATE TABLE public.call_tool_events (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES auth.users(id),
 call_sid text NOT NULL REFERENCES public.calls(call_sid), tool text NOT NULL, result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.voice_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.voice_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.callback_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_tool_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY voice_products_owner ON public.voice_products TO authenticated USING(business_id=(SELECT auth.uid())) WITH CHECK(business_id=(SELECT auth.uid()));
CREATE POLICY voice_orders_owner ON public.voice_orders TO authenticated USING(business_id=(SELECT auth.uid())) WITH CHECK(business_id=(SELECT auth.uid()));
CREATE POLICY callbacks_owner_select ON public.callback_requests FOR SELECT TO authenticated USING(business_id=(SELECT auth.uid()));
CREATE POLICY tool_events_owner_select ON public.call_tool_events FOR SELECT TO authenticated USING(business_id=(SELECT auth.uid()));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.voice_products, public.voice_orders TO authenticated;
GRANT SELECT ON public.callback_requests, public.call_tool_events TO authenticated;
GRANT ALL ON public.voice_products, public.voice_orders, public.callback_requests, public.call_tool_events TO service_role;
CREATE FUNCTION public.voice_tool(p_business uuid, p_call text, p_name text, p_args jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE result jsonb; callback_id uuid;
BEGIN
 IF NOT EXISTS(SELECT 1 FROM public.calls WHERE call_sid=p_call AND business_id=p_business) THEN
   RAISE EXCEPTION 'Appel inconnu pour cette entreprise';
 END IF;
 IF p_name='search_catalog' THEN
  SELECT COALESCE(jsonb_agg(to_jsonb(r)-'business_id'),'[]'::jsonb) INTO result FROM (
   SELECT * FROM public.voice_products WHERE business_id=p_business AND EXISTS (
    SELECT 1 FROM regexp_split_to_table(lower(p_args->>'query'), '\s+') term
    WHERE length(term)>2 AND term NOT IN ('bonjour','vous','pour','avec','cherche','produit','avez','votre','voudrais','est','une','des','les','que','qui')
    AND lower(title||' '||category||' '||description||' '||attributes::text) LIKE '%'||replace(replace(term,'%','\%'),'_','\_')||'%'
   ) ORDER BY updated_at DESC LIMIT LEAST(5,GREATEST(1,COALESCE((p_args->>'limit')::int,5)))
  ) r;
 ELSIF p_name IN ('get_product','check_stock') THEN
  SELECT to_jsonb(p)-'business_id' INTO result FROM public.voice_products p WHERE business_id=p_business AND id=p_args->>'product_id';
  result := COALESCE(result,'{"found":false}'::jsonb);
 ELSIF p_name='get_order_status' THEN
  SELECT jsonb_build_object('verified',true,'reference',reference,'status',status,'delivery_estimate',delivery_estimate,'updated_at',updated_at)
   INTO result FROM public.voice_orders WHERE business_id=p_business AND reference=p_args->>'order_number' AND identity_hash=p_args->>'identity_hash';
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
REVOKE ALL ON FUNCTION public.voice_tool(uuid,text,text,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.voice_tool(uuid,text,text,jsonb) TO service_role;
COMMIT;
