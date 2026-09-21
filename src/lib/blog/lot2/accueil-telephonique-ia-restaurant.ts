import type { EditorialArticle } from "../types";

export const article: EditorialArticle = {
  slug: "accueil-telephonique-ia-restaurant",
  title: "Accueil téléphonique IA pour restaurant : réservations et commandes sans perdre un appel",
  metaTitle: "Accueil téléphonique IA restaurant | AlloClient",
  description: "Comment un accueil téléphonique IA gère réservations, horaires, allergènes et commandes à emporter d'un restaurant, même pendant le coup de feu du service.",
  category: "Secteurs",
  primaryKeyword: "accueil téléphonique IA restaurant",
  summary: "Un accueil téléphonique IA pour restaurant décroche pendant le service, prend les réservations, indique les horaires et le menu, oriente vers la carte pour les allergènes sans jamais donner de conseil médical, et enregistre les commandes à emporter. Il transfère en salle uniquement les demandes qui exigent un humain, comme une privatisation ou une réclamation.",
  sections: [
    {
      id: "probleme-du-telephone-pendant-le-coup-de-feu",
      title: "Le problème du téléphone pendant le coup de feu",
      titleLevel: 2,
      paragraphs: [
        "Entre 12h15 et 13h30, ou 19h30 et 21h, un restaurant tourne à plein régime. Le personnel en salle sert, encaisse, répond aux demandes des tables, et personne n'a de main libre pour décrocher un téléphone qui sonne pour une réservation ou une simple question d'horaire. Résultat classique : l'appel sonne dans le vide, le client raccroche et appelle l'établissement voisin. Ce n'est pas un problème de volonté du personnel, c'est un problème de disponibilité physique aux heures où l'activité au comptoir et en salle est justement maximale.",
        "Le paradoxe est cruel : plus le restaurant a du succès pendant le service, moins il est en mesure de capter de nouveaux clients par téléphone au même moment. Un accueil téléphonique IA change cette équation en répondant systématiquement, y compris à la dixième sonnerie simultanée, sans jamais mettre un appelant en attente indéfinie ni le renvoyer vers une messagerie vocale que peu de gens rappellent réellement.",
      ],
    },
    {
      id: "ce-que-l-ia-peut-gerer-seule",
      title: "Ce que l'IA peut gérer seule au téléphone",
      titleLevel: 2,
      paragraphs: [
        "La majorité des appels entrants d'un restaurant se répartissent en quelques catégories récurrentes : demande de réservation pour tel jour et telle heure, question sur les horaires d'ouverture ou de fermeture de service, question sur la disponibilité pour un grand groupe, demande sur le type de cuisine ou les plats du jour, et commande à emporter. Un agent vocal correctement configuré traite ces demandes de bout en bout, en lisant les créneaux disponibles depuis l'agenda du restaurant et en confirmant la réservation par un message oral clair suivi, si le client le souhaite, d'un SMS de confirmation.",
        "Pour les commandes à emporter, l'agent recueille les plats choisis, les quantités, l'heure de retrait souhaitée et le nom du client, puis transmet la commande formatée à la cuisine ou à l'accueil via le canal déjà utilisé par l'établissement, qu'il s'agisse d'un carnet de commandes numérique ou d'une simple synthèse envoyée à l'équipe. L'objectif n'est pas de remplacer la prise de commande sur place mais d'absorber le flux téléphonique qui, sans cela, interrompt le service en salle.",
      ],
      bullets: [
        "Prise de réservation avec créneau, nombre de couverts et nom",
        "Rappel des horaires d'ouverture, jours de fermeture et coupures",
        "Informations générales sur la carte, le type de cuisine, le parking à proximité",
        "Enregistrement des commandes à emporter avec heure de retrait",
        "Confirmation par SMS ou message vocal de synthèse",
      ],
    },
    {
      id: "allergenes-la-limite-a-ne-jamais-franchir",
      title: "Allergènes et régimes spécifiques : la limite à ne jamais franchir",
      titleLevel: 2,
      paragraphs: [
        "La question des allergènes revient très souvent au téléphone, et c'est un sujet sur lequel un restaurant doit rester extrêmement prudent, IA ou pas. L'agent vocal peut lire la liste des allergènes déclarés pour chaque plat telle qu'elle figure sur la carte officielle affichée en salle, conformément à l'obligation réglementaire d'information sur les allergènes majeurs. En revanche, il ne doit jamais évaluer un risque, ne jamais dire qu'un plat est \"sans danger\" pour telle allergie, et ne jamais improviser une réponse qui ne figure pas explicitement dans la fiche produit fournie par le restaurant.",
        "La bonne pratique consiste à formuler une réponse factuelle du type : \"Le plat contient du gluten et des fruits à coque selon notre fiche allergènes, mais pour toute allergie sévère je vous invite à en parler directement avec la salle ou la cuisine à votre arrivée.\" Cette formulation transmet l'information disponible sans se substituer à un dialogue humain nécessaire quand la santé du client est en jeu. Un restaurant qui configure mal cet agent risque une réponse rassurante mais fausse, ce qui est bien plus dangereux qu'une absence de réponse.",
      ],
    },
    {
      id: "reservations-de-groupe-et-privatisations",
      title: "Réservations de groupe et privatisations : savoir transférer",
      titleLevel: 2,
      paragraphs: [
        "Toutes les demandes ne se valent pas. Une réservation pour deux personnes un mardi soir est un cas standard que l'agent vocal traite sans difficulté. Une demande de privatisation de salle pour un anniversaire de 40 personnes, une demande de menu sur mesure pour un événement d'entreprise, ou une négociation tarifaire pour un mariage relèvent d'une discussion commerciale que seul le gérant ou le responsable de salle peut mener. L'agent doit reconnaître ces signaux, par exemple un nombre de couverts élevé ou le mot \"privatisation\", et proposer immédiatement un transfert ou une prise de coordonnées avec rappel programmé.",
        "Ce tri automatique évite deux écueils : engager le restaurant sur des conditions non validées, ou au contraire perdre un événement à forte valeur parce que personne n'a rappelé à temps. Avec AlloClient, ce type de règle se configure en amont dans le scénario de l'agent, avec un transfert direct vers un numéro de portable du gérant en journée ou une prise de message détaillé en dehors des horaires d'ouverture du standard.",
      ],
    },
    {
      id: "horaires-particuliers-et-jours-feries",
      title: "Horaires particuliers, jours fériés et fermetures exceptionnelles",
      titleLevel: 3,
      paragraphs: [
        "La restauration connaît des variations d'horaires fréquentes : fermeture le lundi, service continu le week-end, coupure l'après-midi en semaine, fermeture annuelle en août, jour férié travaillé ou non. Un agent vocal mal mis à jour donnera une information fausse et fera perdre un client qui se déplace pour rien ou qui, à l'inverse, renonce à réserver alors que le restaurant est ouvert. La mise à jour du calendrier d'exceptions doit être un réflexe simple, accessible depuis un tableau de bord, sans intervention technique.",
        "Un bon réflexe consiste à préparer les fermetures exceptionnelles au moins une semaine à l'avance dans la configuration de l'agent, en particulier pour les périodes de vacances scolaires ou les jours fériés où les habitudes de sortie du public changent fortement. L'agent peut aussi proposer une date de réouverture et, le cas échéant, recueillir les coordonnées d'un client pour un rappel automatique dès la reprise du service.",
      ],
    },
    {
      id: "commandes-a-emporter-et-livraison",
      title: "Commandes à emporter et articulation avec la livraison",
      titleLevel: 3,
      paragraphs: [
        "De nombreux restaurants combinent aujourd'hui plusieurs canaux de commande : téléphone, plateforme de livraison tierce, click and collect via un site web. L'accueil téléphonique IA se positionne comme un canal supplémentaire, souvent le plus rentable puisqu'il ne prélève aucune commission contrairement aux plateformes. Il est important que l'agent sache indiquer clairement au client les délais de préparation réalistes, en tenant compte de l'affluence en cuisine à l'heure de l'appel, pour éviter les retraits qui arrivent trop tôt et créent de l'attente sur place.",
        "Certains établissements choisissent de limiter les commandes à emporter par téléphone aux heures creuses et de rediriger vers le site en ligne aux heures de pointe, pour ne pas surcharger la cuisine. Ce type de règle horaire se paramètre facilement dans le scénario vocal, avec un message adapté du type : \"Pour un retrait avant 20h nous sommes complets, je peux vous proposer un créneau après 20h30 ou vous orienter vers notre commande en ligne.\"",
      ],
    },
    {
      id: "cas-concret",
      title: "Cas concret : un bistrot de quartier un vendredi soir",
      titleLevel: 2,
      paragraphs: [
        "Un bistrot de vingt-cinq couverts reçoit un vendredi soir une série d'appels alors que la salle est pleine et que le service bat son plein. Un premier appel demande s'il reste une table pour deux à 21h : l'agent vocal consulte le plan de salle numérique, confirme la disponibilité et prend la réservation au nom du client avec un rappel du délai de tolérance en cas de retard. Un deuxième appel, presque simultané, concerne une commande à emporter de trois plats : l'agent l'enregistre, indique un retrait possible à 20h45 compte tenu de la charge en cuisine, et confirme par SMS.",
        "Un troisième appel demande si le tartare de bœuf peut être préparé sans un ingrédient précis pour une allergie. L'agent lit la fiche allergènes du plat, indique les allergènes déclarés, et invite le client à en discuter avec la salle à son arrivée pour toute question de sécurité alimentaire. Un quatrième appel concerne une privatisation pour un anniversaire de trente personnes le mois suivant : l'agent identifie la demande comme non standard, prend les coordonnées et programme un rappel du gérant le lendemain matin. Aucun de ces quatre appels n'a occupé un membre du personnel pendant le service, et aucun n'a été perdu.",
      ],
    },
    {
      id: "erreurs-a-eviter",
      title: "Erreurs à éviter lors de la mise en place",
      titleLevel: 2,
      paragraphs: [
        "Certaines erreurs reviennent souvent quand un restaurant configure son accueil téléphonique IA pour la première fois, et elles nuisent directement à l'expérience client si elles ne sont pas corrigées avant la mise en service.",
      ],
      bullets: [
        "Laisser l'agent répondre sur les allergies sans fiche allergènes précise et validée par la cuisine",
        "Ne pas synchroniser le calendrier de réservation en temps réel, créant des doubles réservations",
        "Oublier de mettre à jour les fermetures exceptionnelles avant un jour férié ou des congés",
        "Configurer un agent qui promet un délai de préparation irréaliste aux heures de pointe",
        "Ne pas prévoir de règle de transfert claire pour les grands groupes et les privatisations",
        "Donner un ton trop scripté qui ne correspond pas à l'ambiance conviviale de l'établissement",
      ],
    },
    {
      id: "checklist-de-mise-en-place",
      title: "Checklist avant mise en service",
      titleLevel: 2,
      paragraphs: [
        "Avant d'activer l'accueil téléphonique IA sur la ligne principale du restaurant, il est utile de vérifier une série de points concrets qui conditionnent la qualité des premiers appels traités.",
      ],
      bullets: [
        "Vérifier que la carte et la fiche allergènes fournies à l'agent sont à jour et validées par la cuisine",
        "Synchroniser l'agenda de réservation utilisé par la salle avec celui consulté par l'agent",
        "Définir les règles de transfert pour groupes, privatisations et réclamations",
        "Renseigner les horaires précis, y compris coupures et jours de fermeture habituels",
        "Tester un appel de réservation, un appel de commande à emporter et un appel sur les allergènes",
        "Prévoir un canal de notification immédiate vers la cuisine ou l'accueil pour les commandes prises",
      ],
    },
    {
      id: "ce-qu-il-ne-faut-pas-automatiser",
      title: "Ce qu'il ne faut pas automatiser",
      titleLevel: 2,
      paragraphs: [
        "Un accueil téléphonique IA pour restaurant n'a pas vocation à traiter toutes les situations sans supervision humaine. Les réclamations sur une expérience passée, par exemple un client mécontent d'un précédent repas, doivent être transférées vers le gérant plutôt que traitées par un agent qui ne peut ni s'excuser de manière crédible ni proposer un geste commercial engageant l'établissement. De même, toute négociation tarifaire, tout devis pour un événement sur mesure, et toute question portant sur la composition exacte d'un plat au-delà de la fiche allergènes standard doivent revenir à une personne de l'équipe.",
        "Il ne faut pas non plus laisser l'agent improviser sur des sujets sensibles comme une intoxication alimentaire signalée par un client : ce type d'appel doit être immédiatement transféré à un responsable, avec prise de coordonnées précises, sans qu'aucune réponse rassurante ou minimisante ne soit formulée par l'IA. Le rôle de l'agent est de fluidifier les demandes courantes, pas de se substituer au jugement humain sur des situations à enjeu.",
      ],
    },
  ],
  faq: [
    {
      question: "L'IA peut-elle vraiment prendre une réservation en pleine heure de pointe ?",
      answer: "Oui, c'est justement le scénario où elle apporte le plus de valeur : elle répond à plusieurs appels simultanés, consulte l'agenda de réservation en temps réel et confirme un créneau sans mettre le client en attente. Le personnel en salle, occupé à servir, n'a pas besoin d'interrompre son service pour répondre au téléphone. La confirmation peut être doublée d'un SMS pour éviter tout malentendu sur l'heure ou le nombre de couverts.",
    },
    {
      question: "Que se passe-t-il si un client demande un conseil sur une allergie sévère ?",
      answer: "L'agent communique uniquement les allergènes déclarés dans la fiche produit du restaurant, sans jamais évaluer un risque médical ni rassurer sur la sécurité d'un plat. Pour toute allergie sévère, il invite systématiquement le client à en parler directement avec la salle ou la cuisine à son arrivée, ou propose un transfert vers un responsable si l'appel a lieu pendant les horaires d'ouverture du standard.",
    },
    {
      question: "L'agent vocal peut-il gérer les commandes à emporter comme un serveur ?",
      answer: "Il peut enregistrer les plats, les quantités et l'heure de retrait souhaitée, puis transmettre la commande à la cuisine ou à l'accueil selon le canal déjà utilisé par l'établissement. Il tient compte des délais de préparation réalistes en fonction de l'affluence pour proposer un créneau de retrait cohérent, évitant les commandes qui arrivent trop tôt ou trop tard par rapport à la charge en cuisine.",
    },
    {
      question: "Comment l'IA sait-elle que le restaurant est fermé un jour férié précis ?",
      answer: "Le calendrier d'exceptions, incluant jours fériés travaillés ou non, fermetures annuelles et congés, se met à jour depuis un tableau de bord simple, sans intervention technique. Il est recommandé d'anticiper ces mises à jour au moins une semaine à l'avance, en particulier avant les périodes de vacances scolaires où les habitudes de réservation évoluent sensiblement.",
    },
    {
      question: "Un client peut-il toujours parler à une personne réelle ?",
      answer: "Oui, l'agent est configuré pour transférer immédiatement vers la salle ou le gérant les demandes complexes, comme une privatisation, une réclamation ou une question tarifaire sur un événement. Pendant les horaires de fermeture du standard, il prend un message détaillé avec les coordonnées du client pour permettre un rappel dès la réouverture, plutôt que de laisser l'appel sans suite.",
    },
    {
      question: "Faut-il changer de numéro de téléphone pour utiliser AlloClient ?",
      answer: "Non, le numéro existant du restaurant reste inchangé. AlloClient se connecte à la ligne actuelle et prend en charge les appels selon les règles définies, avec la possibilité de transférer vers un portable ou un poste fixe en salle dès qu'une situation le justifie. Le journal des appels permet ensuite de retrouver la liste des réservations et commandes prises pendant la journée.",
    },
  ],
  relatedSlugs: ["accueil-telephonique-ia-hotel", "reduire-appels-manques-entreprise-ia", "prise-rendez-vous-telephone-ia"],
};
