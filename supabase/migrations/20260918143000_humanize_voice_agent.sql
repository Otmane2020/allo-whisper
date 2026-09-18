-- Humanise l'accueil et accélère les configurations restées sur l'ancien défaut.
ALTER TABLE public.telephony_configs
  ALTER COLUMN greeting_message SET DEFAULT 'Bonjour, je suis Léa, votre conseillère. Comment puis-je vous aider ?',
  ALTER COLUMN speech_rate SET DEFAULT 1.15;
UPDATE public.telephony_configs
SET greeting_message = 'Bonjour, je suis Léa, votre conseillère. Comment puis-je vous aider ?',
    speech_rate = 1.15,
    updated_at = now()
WHERE greeting_message ILIKE '%assistante virtuelle%'
   OR speech_rate IN (1.0, 1.08);
