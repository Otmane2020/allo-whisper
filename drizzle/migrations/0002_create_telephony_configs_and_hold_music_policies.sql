CREATE TABLE public.telephony_configs (
  business_id uuid PRIMARY KEY,
  greeting_message text NOT NULL DEFAULT 'Bonjour et bienvenue. Je suis votre assistante virtuelle. Comment puis-je vous aider aujourd''hui ?',
  voice_gender text NOT NULL DEFAULT 'femme' CHECK (voice_gender IN ('femme','homme')),
  language text NOT NULL DEFAULT 'fr-FR',
  speech_rate numeric NOT NULL DEFAULT 1.0,
  response_delay_seconds integer NOT NULL DEFAULT 5 CHECK (response_delay_seconds IN (0,5,10,15)),
  hold_message text NOT NULL DEFAULT 'Un instant, je consulte votre dossier.',
  hold_music_type text NOT NULL DEFAULT 'library' CHECK (hold_music_type IN ('library','custom','none')),
  hold_music_library_id text NOT NULL DEFAULT 'douceur',
  hold_music_path text,
  hold_music_volume numeric NOT NULL DEFAULT 0.5,
  hold_music_loop boolean NOT NULL DEFAULT true,
  transfer_number text,
  after_hours_message text NOT NULL DEFAULT 'Nos bureaux sont actuellement fermés. Laissez-nous un message, nous vous rappelons.',
  voicemail_message text NOT NULL DEFAULT 'Personne ne peut prendre votre appel pour le moment. Laissez un message après le signal.',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.telephony_configs TO authenticated;
GRANT ALL ON public.telephony_configs TO service_role;

ALTER TABLE public.telephony_configs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Chaque entreprise gère sa configuration téléphonique"
ON public.telephony_configs
FOR ALL
TO authenticated
USING (business_id = auth.uid())
WITH CHECK (business_id = auth.uid());

CREATE POLICY "hold-music: lecture de son dossier"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'hold-music' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "hold-music: import dans son dossier"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'hold-music' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "hold-music: mise à jour de son dossier"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'hold-music' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'hold-music' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "hold-music: suppression de son dossier"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'hold-music' AND (storage.foldername(name))[1] = auth.uid()::text);