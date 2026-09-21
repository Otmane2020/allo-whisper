BEGIN;
UPDATE public.profiles
SET is_superadmin = true
WHERE lower(email) = lower('benyahya.otmane@gmail.com');
COMMIT;
