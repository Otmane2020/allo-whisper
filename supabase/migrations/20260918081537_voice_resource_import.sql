BEGIN;
CREATE FUNCTION public.voice_import_resources(p_products jsonb,p_orders jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE owner uuid := auth.uid();
BEGIN
 IF owner IS NULL OR jsonb_typeof(p_products)<>'array' OR jsonb_typeof(p_orders)<>'array' OR jsonb_array_length(p_products)>500 OR jsonb_array_length(p_orders)>500 OR length(p_products::text)+length(p_orders::text)>500000 THEN RAISE EXCEPTION 'Import invalide'; END IF;
 INSERT INTO public.voice_products(business_id,id,title,category,description,attributes,price,currency,stock)
 SELECT owner,x.id,x.title,COALESCE(x.category,''),COALESCE(x.description,''),COALESCE(x.attributes,'{}'),x.price,COALESCE(x.currency,'EUR'),x.stock
 FROM jsonb_to_recordset(p_products) x(id text,title text,category text,description text,attributes jsonb,price numeric,currency text,stock int)
 ON CONFLICT(business_id,id) DO UPDATE SET title=EXCLUDED.title,category=EXCLUDED.category,description=EXCLUDED.description,attributes=EXCLUDED.attributes,price=EXCLUDED.price,currency=EXCLUDED.currency,stock=EXCLUDED.stock,updated_at=now();
 INSERT INTO public.voice_orders(business_id,reference,identity_hash,status,delivery_estimate)
 SELECT owner,x.reference,x.identity_hash,x.status,x.delivery_estimate FROM jsonb_to_recordset(p_orders) x(reference text,identity_hash text,status text,delivery_estimate text)
 ON CONFLICT(business_id,reference) DO UPDATE SET identity_hash=EXCLUDED.identity_hash,status=EXCLUDED.status,delivery_estimate=EXCLUDED.delivery_estimate,updated_at=now();
 RETURN jsonb_build_object('products',jsonb_array_length(p_products),'orders',jsonb_array_length(p_orders));
END $$;
REVOKE ALL ON FUNCTION public.voice_import_resources(jsonb,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.voice_import_resources(jsonb,jsonb) TO authenticated;
COMMIT;
