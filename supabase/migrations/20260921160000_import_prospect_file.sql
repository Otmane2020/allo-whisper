BEGIN;
INSERT INTO public.sales_prospects (company_name, phone, website, activity, source, status, notes)
SELECT * FROM (VALUES
 ('La Maison – Nad Yut', '+33 7 57 82 62 39', 'https://www.google.com/maps/place/?q=place_id:ChIJKYmUkX5z5kcRvwXRyXAoRl8', 'Boutique déco / cadeaux — Paris 11', 'fichier prospects', 'to_review', 'Clients UK, livraison et emballage cadeau ; pitch : disponibilité, prix, livraison et messages quand la boutique est fermée.'),
 ('Fleux', '+33 1 53 00 93 30', 'https://www.google.com/maps/place/?q=place_id:ChIJD6pku-xv5kcRXwJMg_UTqB8', 'Boutique déco / cadeaux — Paris 4', 'fichier prospects', 'to_review', 'Cinq espaces et forte fréquentation ; pitch : stock, cadeaux, livraison et appels manqués.'),
 ('L’Atelier de Pablo', '+33 9 55 65 16 06', 'https://www.google.com/maps/place/?q=place_id:ChIJLSs9ZhRu5kcRI-ZaNrMPXPM', 'Concept store multi-produits — Paris 10', 'fichier prospects', 'to_review', 'Suivi de commande et changement d’adresse ; pitch : commandes, horaires, ateliers et rappels.'),
 ('Rêve de déco', '+33 1 45 33 00 33', 'https://www.google.com/maps/place/?q=place_id:ChIJ4SLALOVv5kcR1-uQkmbrLv0', 'Boutique déco / cadeaux — Paris 7', 'fichier prospects', 'to_review', 'Gérante souvent seule au conseil ; pitch : répondre pendant les visites et transférer les demandes.'),
 ('Ligne Claire', '+33 1 42 73 03 09', 'https://www.google.com/maps/place/?q=place_id:ChIJdYAYMSNw5kcRmcw1T-oy93c', 'Boutique déco / cadeaux — Paris 15', 'fichier prospects', 'to_review', 'Boutique historique ; pitch : horaires, disponibilité et messages hors ouverture.'),
 ('La Maison du Roy', '+33 1 45 51 29 94', 'https://www.google.com/maps/place/?q=place_id:ChIJoQPAGxFv5kcRFufp17PFeNE', 'Boutique déco / cadeaux — Paris 9', 'fichier prospects', 'to_review', 'Forte saisonnalité ; pitch : absorber les pics d’appels et questions stock.'),
 ('From Mouth to Ear Maison', '+33 1 44 61 07 03', 'https://www.google.com/maps/place/?q=place_id:ChIJ31JtfgJu5kcRHpe2DDnN9uY', 'Boutique déco / cadeaux — Paris 4', 'fichier prospects', 'to_review', 'Petite équipe ; pitch : accueil téléphonique quand le personnel est en boutique.'),
 ('Le Grand Comptoir', '+33 1 40 49 00 95', 'https://www.google.com/maps/place/?q=place_id:ChIJw-6yk9Rx5kcRmv2nmbuyRCo', 'Concept store multi-produits — Paris 7', 'fichier prospects', 'to_review', 'Questions échange et retour ; pitch : qualifier les demandes et préparer les rappels.'),
 ('La Joie de Vivre', '+33 1 43 25 00 79', 'https://www.google.com/maps/place/?q=place_id:ChIJW2DEatlx5kcRQuVyORFYQ38', 'Boutique déco / cadeaux — Paris 6', 'fichier prospects', 'to_review', 'Questions fréquentes sur les horaires ; pitch : accueil 24h/24 et informations fiables.'),
 ('Soi Paris – Marais', '+33 9 73 66 30 42', 'https://www.google.com/maps/place/?q=place_id:ChIJewmbNUNv5kcRu08YqEHLtMM', 'Boutique prêt-à-porter — Paris 3', 'fichier prospects', 'to_review', 'Ouvert 7j/7 ; pitch : tailles, disponibilité, retours et demandes clients.')
) AS seed(company_name, phone, website, activity, source, status, notes)
WHERE NOT EXISTS (SELECT 1 FROM public.sales_prospects p WHERE p.company_name = seed.company_name);
COMMIT;
