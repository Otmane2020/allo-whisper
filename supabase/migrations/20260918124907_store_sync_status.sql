CREATE OR REPLACE FUNCTION store_sync_private.configure(p_secret text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE secret_id uuid;
BEGIN
 IF p_secret IS NULL THEN RETURN EXISTS(SELECT 1 FROM cron.job WHERE jobname='alloclient-store-sync' AND active); END IF;
 IF length(p_secret)<16 THEN RAISE EXCEPTION 'Secret invalide'; END IF;
 SELECT id INTO secret_id FROM vault.secrets WHERE name='alloclient_store_sync_token';
 IF secret_id IS NULL THEN PERFORM vault.create_secret(p_secret,'alloclient_store_sync_token');
 ELSE PERFORM vault.update_secret(secret_id,p_secret); END IF;
 PERFORM cron.schedule('alloclient-store-sync','* * * * *','select store_sync_private.tick();');
 RETURN true;
END $$;
