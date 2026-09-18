-- Humanise l'accueil et accélère les configurations restées sur l'ancien défaut.
ALTER TABLE public.telephony_configs
  ALTER COLUMN greeting_message SET DEFAULT 'Bonjour, je suis Léa, votre conseillère. Comment puis-je vous aider ?',
  ALTER COLUMN speech_rate SET DEFAULT 1.15;

UPDATE public.telephony_configs
SET
  greeting_message = CASE
    WHEN greeting_message ILIKE '%assistante virtuelle%'
      THEN 'Bonjour, je suis Léa, votre conseillère. Comment puis-je vous aider ?'
    ELSE greeting_message
  END,
  speech_rate = CASE
    WHEN speech_rate IN (1.0, 1.08) THEN 1.15
    ELSE speech_rate
  END,
  updated_at = now()
WHERE greeting_message ILIKE '%assistante virtuelle%'
   OR speech_rate IN (1.0, 1.08);
