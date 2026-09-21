BEGIN;
INSERT INTO public.sales_prospects (company_name, phone, email, website, activity, source, status, notes)
SELECT * FROM (VALUES
  ('Meubles Flahaut — Saint-Léonard', '03 21 91 02 71', 'info@meubles-flahaut.com', 'https://meubles-flahaut.com/', 'Magasin de meubles et conseil produit', 'L’Ameublier', 'to_review', 'Contact public trouvé sur le site de l’enseigne. Valider avant appel.'),
  ('Meubles Flahaut — Le Touquet', '03 21 05 64 95', 'info@meubles-flahaut.com', 'https://meubles-flahaut.com/', 'Magasin de meubles et conseil produit', 'L’Ameublier', 'to_review', 'Contact public trouvé sur le site de l’enseigne. Valider avant appel.'),
  ('Meubles Cousot — Moyenmoutier', '03 29 41 51 78', 'meubles.cousot@wanadoo.fr', '', 'Magasin de meubles, commandes et SAV', 'L’Ameublier', 'to_review', 'Contact public trouvé sur le site de l’enseigne. Valider avant appel.'),
  ('L’Ameublement du Haut-Doubs — Pontarlier', '03 81 39 22 97', 'contact@innside.fr', '', 'Magasin de meubles et aménagement', 'L’Ameublier', 'to_review', 'Contact public trouvé sur le site de l’enseigne. Valider avant appel.'),
  ('Flokk France — Aubervilliers', '01 48 61 99 12', 'info-france@flokk.com', 'https://www.flokk.com/fr/', 'Mobilier professionnel et showroom', 'Recherche web — site officiel', 'to_review', 'Contact public trouvé sur le site officiel. Valider avant appel.')
) AS seed(company_name, phone, email, website, activity, source, status, notes)
WHERE NOT EXISTS (SELECT 1 FROM public.sales_prospects p WHERE p.company_name = seed.company_name);
COMMIT;
