import type { EditorialArticle } from "../types";

export const article: EditorialArticle = {
  slug: "accueil-telephonique-ia-depannage-urgence",
  title: "Accueil téléphonique IA pour le dépannage d'urgence : serrurerie, chauffage, sinistres",
  metaTitle: "Agent vocal IA dépannage urgence | AlloClient",
  description: "Comment un agent vocal IA dépannage urgence trie les appels de serrurerie, chauffage et sinistres, sécurise l'astreinte et transfère immédiatement les cas critiques.",
  category: "Dépannage & urgence",
  primaryKeyword: "agent vocal IA dépannage urgence",
  summary: "Un agent vocal IA dépannage urgence répond en moins de deux sonneries, distingue une urgence réelle (fuite de gaz, porte bloquée avec personne à l'intérieur, dégât des eaux actif) d'une demande différable, recueille l'adresse exacte et déclenche un transfert immédiat vers l'astreinte quand un critère de danger est confirmé, tout en laissant une trace horodatée de chaque appel.",
  sections: [
    {
      id: "pourquoi-le-depannage-urgence-est-different",
      title: "Pourquoi le dépannage d'urgence exige un traitement téléphonique spécifique",
      titleLevel: 2,
      paragraphs: [
        "Un serrurier, un chauffagiste ou une entreprise de sinistres reçoit des appels à toute heure, souvent dans un contexte de stress : porte claquée avec un enfant seul dans l'appartement, chaudière en panne un soir de grand froid, fuite d'eau qui inonde le palier. Contrairement à un standard classique, l'enjeu n'est pas de qualifier poliment un prospect mais de distinguer en quelques secondes ce qui relève du danger immédiat de ce qui peut attendre le lendemain matin. Un répondeur classique ou une messagerie vocale échoue sur ce point précis : l'appelant raccroche et compose le numéro du concurrent suivant.",
        "L'agent vocal IA dépannage urgence est construit pour ce contexte : il décroche systématiquement, pose les bonnes questions dans le bon ordre et applique une grille de décision qui ressemble à celle d'un régulateur, sans jamais se substituer à un avis médical ou pompier. Il ne remplace pas le 18 ou le 112 : au contraire, une des premières règles de configuration consiste à orienter vers ces numéros dès qu'un signal de danger vital apparaît, avant même de continuer la qualification commerciale.",
      ],
    },
    {
      id: "tri-de-l-urgence-en-pratique",
      title: "Le tri de l'urgence : comment l'agent distingue le critique du différable",
      titleLevel: 2,
      paragraphs: [
        "Le tri repose sur un arbre de questions courtes, formulées pour un appelant sous tension. Pour une serrurerie, l'agent demande d'abord si quelqu'un est enfermé dedans ou dehors, si un enfant ou une personne âgée est seule, et si la porte est simplement claquée ou si la clé a cassé dans le cylindre. Pour le chauffage, il demande si l'odeur de gaz est perceptible, si le logement est totalement sans chauffage par grand froid avec des personnes fragiles présentes, ou s'il s'agit d'une baisse de performance sans risque immédiat. Pour les sinistres, il vérifie si l'eau ou le dégât est en cours (actif) ou déjà stabilisé (constaté la veille par exemple).",
        "Exemple de dialogue type pour une fuite de gaz suspectée : l'appelant dit \"ça sent le gaz dans la cuisine\". L'agent répond immédiatement : \"Par sécurité, coupez si possible l'arrivée de gaz, ouvrez les fenêtres, ne actionnez aucun interrupteur électrique, et appelez le numéro d'urgence gaz ou le 18. Je vous transfère aussi tout de suite à notre astreinte technique pour qu'elle vous rappelle dans la minute.\" L'agent ne tente jamais de diagnostiquer la cause par téléphone : son rôle s'arrête à la mise en sécurité verbale et au déclenchement du bon canal humain.",
        "Pour les cas différables — une porte de placard qui coince, un chauffe-eau bruyant sans fuite, un devis pour une future intervention de sinistre — l'agent recueille les informations utiles (nature du problème, disponibilités, type de logement) et propose un créneau dans la journée ou le lendemain selon les capacités communiquées par l'entreprise, sans mobiliser l'astreinte de nuit.",
      ],
    },
    {
      id: "collecte-de-l-adresse-et-verification",
      title: "Collecte de l'adresse : précision, vérification et cas particuliers",
      titleLevel: 3,
      paragraphs: [
        "Une intervention d'urgence mal localisée fait perdre un temps précieux au technicien envoyé sur place. L'agent demande l'adresse complète avec numéro, étage, code d'accès et point de repère si nécessaire, puis la répète à voix haute pour confirmation : \"Je confirme : 14 rue des Lilas, bâtiment B, 3e étage, code 2584B, c'est bien cela ?\". Cette reformulation systématique réduit les erreurs de saisie qui, dans le dépannage à domicile, se traduisent directement par un technicien perdu ou en retard.",
        "Pour les immeubles sans nom visible ou les zones rurales sans adressage précis, l'agent demande un point de repère fiable (commerce, croisement, couleur du portail) et note un numéro de téléphone de rappel direct, distinct du numéro appelant si l'appel provient d'un fixe partagé. Ces détails sont transmis tels quels au technicien ou à l'astreinte, sans reformulation qui risquerait de perdre une nuance utile sur le terrain.",
      ],
    },
    {
      id: "regles-de-securite-a-integrer",
      title: "Les règles de sécurité que l'agent applique avant tout argumentaire commercial",
      titleLevel: 3,
      paragraphs: [
        "Avant de parler délai ou tarif, l'agent vocal applique une série de consignes de sécurité standardisées et validées par l'entreprise elle-même, pas improvisées par l'IA. Pour le gaz : couper l'arrivée si accessible, ne pas actionner d'interrupteur, aérer, évacuer si l'odeur est forte. Pour l'électricité : couper le disjoncteur général si un risque de court-circuit est évoqué. Pour l'eau : couper la vanne d'arrivée générale si le sinistré sait la localiser, et protéger les biens électriques proches de la zone humide. Ces messages sont dits une seule fois, de façon claire, puis l'agent enchaîne sur la prise en charge.",
        "Ces consignes ne sont jamais présentées comme un diagnostic technique ni un substitut à l'intervention professionnelle : elles sont formulées comme des gestes conservatoires en attendant l'arrivée du technicien ou le retour de l'astreinte, avec un rappel explicite que les services d'urgence publics restent la priorité en cas de danger vital.",
      ],
    },
    {
      id: "astreinte-et-transfert-immediat",
      title: "Astreinte et transfert immédiat : le cœur du dispositif",
      titleLevel: 2,
      paragraphs: [
        "Dès qu'un critère d'urgence réelle est confirmé, l'agent déclenche un transfert immédiat vers la ligne d'astreinte, en parallèle d'un SMS ou d'une notification contenant l'adresse, la nature du problème et l'heure d'appel. Si l'astreinte ne décroche pas dans le délai configuré (par exemple 45 secondes), l'agent relance automatiquement une deuxième personne de la liste d'astreinte ou bascule sur un message garantissant un rappel sous un délai annoncé, plutôt que de laisser l'appelant sans réponse.",
        "Ce mécanisme de cascade est paramétré avec l'entreprise : ordre des personnes à contacter selon le jour et l'horaire, zones géographiques couvertes par chaque technicien, et plage horaire au-delà de laquelle certaines interventions ne sont plus proposées de nuit (par exemple les devis non urgents basculent au lendemain 8h). L'agent ne décide jamais seul d'annuler une intervention urgente faute de disponibilité : il informe la personne d'astreinte et laisse la décision finale à un humain formé, tout en donnant à l'appelant une estimation honnête du délai.",
      ],
    },
    {
      id: "cas-concret-nuit-hiver",
      title: "Cas concret : une nuit d'hiver avec trois appels simultanés",
      titleLevel: 2,
      paragraphs: [
        "Un vendredi soir de janvier, une chaudière individuelle tombe en panne dans un immeuble ancien. Trois locataires appellent la même entreprise de dépannage chauffage à quelques minutes d'intervalle. Le premier appel concerne une baisse de température modérée chez une personne seule sans enfant ni personne âgée : l'agent propose un rendez-vous le lendemain matin à 8h et confirme par SMS. Le deuxième appel vient d'une famille avec un nourrisson et plus de chauffage du tout depuis la veille au soir : l'agent identifie un critère de vulnérabilité, déclenche le transfert vers l'astreinte et informe l'appelant qu'un technicien sera contacté sous 20 minutes pour confirmer un passage dans la nuit.",
        "Le troisième appel signale une forte odeur de gaz près de la chaudière : l'agent interrompt immédiatement la collecte d'informations commerciales, donne les consignes de sécurité (couper l'arrivée si possible, aérer, ne pas allumer de flamme ni d'interrupteur), recommande d'appeler le numéro d'urgence gaz ou le 18 sans attendre, et transfère en parallèle à l'astreinte technique avec la mention \"odeur de gaz signalée\" en tête de la fiche. Les trois appels ont été traités en moins de trois minutes chacun, avec un niveau de priorité différent et documenté, sans qu'aucun appelant n'ait eu à rappeler deux fois.",
      ],
    },
    {
      id: "ce-que-l-agent-ne-doit-jamais-faire",
      title: "Ce que l'agent ne doit jamais faire dans un contexte d'urgence",
      titleLevel: 2,
      paragraphs: [
        "La frontière entre assistance téléphonique et acte technique ou médical doit rester nette. L'agent vocal ne pose pas de diagnostic sur la cause d'une panne, ne donne pas d'instructions de réparation qui impliqueraient de manipuler une installation de gaz ou d'électricité au-delà d'une coupure de sécurité simple, et n'improvise jamais un tarif définitif sans validation humaine pour une intervention complexe. Il ne doit pas non plus minimiser un signal d'alerte pour accélérer la conversation : mieux vaut un transfert par excès de prudence qu'un risque ignoré.",
      ],
      bullets: [
        "Ne jamais donner d'instruction de réparation impliquant une manipulation risquée du gaz, de l'électricité ou d'une installation sous pression.",
        "Ne jamais retarder l'orientation vers le 18, le 112 ou le numéro d'urgence gaz quand un signal de danger vital est exprimé.",
        "Ne jamais annuler seul une intervention urgente faute de technicien disponible : la décision revient à un humain d'astreinte.",
        "Ne jamais promettre un délai d'intervention chiffré sans validation par l'équipe technique en amont.",
        "Ne jamais collecter de paiement par téléphone avant l'intervention pour un dépannage d'urgence non contractualisé.",
      ],
    },
    {
      id: "checklist-mise-en-place",
      title: "Checklist de mise en place pour une entreprise de dépannage",
      titleLevel: 2,
      paragraphs: [
        "La mise en place d'un agent vocal IA dépannage urgence demande une préparation en amont avec les équipes techniques, pas uniquement avec le service commercial. Cette checklist résume les éléments à valider avant la mise en production.",
      ],
      bullets: [
        "Définir avec les techniciens la liste exacte des critères déclenchant un transfert immédiat (odeur de gaz, personne enfermée, fuite active, absence totale de chauffage avec personne vulnérable).",
        "Rédiger et faire valider par un responsable sécurité les consignes conservatoires dites par l'agent avant transfert.",
        "Construire la liste d'astreinte en cascade avec les horaires, jours et zones géographiques de chaque technicien.",
        "Fixer le délai de décroché de l'astreinte avant relance automatique vers la personne suivante.",
        "Configurer la notification (SMS ou app) envoyée en parallèle du transfert avec adresse, nature du problème et heure d'appel.",
        "Prévoir un message clair de report vers le 18, le 112 ou le numéro d'urgence gaz pour les cas de danger vital.",
        "Tester le parcours avec des scénarios réels enregistrés par les techniciens eux-mêmes, pas seulement des scripts théoriques.",
      ],
    },
    {
      id: "limites-a-connaitre",
      title: "Ce qu'il ne faut pas automatiser",
      titleLevel: 2,
      paragraphs: [
        "Certaines décisions doivent rester humaines même avec un agent vocal performant. L'évaluation du danger vital réel (par exemple confirmer qu'une odeur de gaz nécessite une évacuation complète) reste du ressort des services d'urgence, jamais de l'IA. De même, le choix final d'envoyer ou non un technicien la nuit pour un cas limite, la négociation d'un tarif d'intervention exceptionnelle, ou la gestion d'un appelant en détresse psychologique manifeste doivent être transférés à un humain formé sans délai, l'agent se contentant de sécuriser l'appel et de transmettre le contexte.",
        "L'agent ne doit pas non plus être configuré pour dissuader un appel jugé à tort comme non urgent : en cas de doute exprimé par l'appelant lui-même, la règle par défaut doit toujours pencher vers l'escalade plutôt que vers le classement en \"peut attendre\".",
      ],
    },
  ],
  faq: [
    {
      question: "L'agent vocal peut-il remplacer un appel au 18 ou au 112 ?",
      answer: "Non, jamais. L'agent vocal IA dépannage urgence est configuré pour orienter immédiatement l'appelant vers les numéros d'urgence publics dès qu'un signal de danger vital est détecté, comme une odeur de gaz forte ou un risque d'incendie. Il continue ensuite à transférer l'appel vers l'astreinte technique de l'entreprise en parallèle, mais ne se substitue jamais aux services de secours ni ne retarde leur intervention.",
    },
    {
      question: "Comment l'agent distingue-t-il une urgence réelle d'une demande qui peut attendre ?",
      answer: "Il applique une grille de questions validée avec l'entreprise : présence de danger (gaz, fuite active, personne enfermée), présence de personnes vulnérables (enfant seul, personne âgée sans chauffage par grand froid), et caractère actif ou stabilisé du problème. Selon les réponses, il déclenche soit un transfert immédiat vers l'astreinte, soit une prise de rendez-vous différée dans les créneaux disponibles communiqués par l'entreprise.",
    },
    {
      question: "Que se passe-t-il si personne ne décroche à l'astreinte ?",
      answer: "L'agent relance automatiquement la personne suivante dans la liste d'astreinte configurée, selon un ordre et des horaires définis à l'avance avec l'entreprise. Si aucune personne ne répond après les tentatives prévues, l'agent informe l'appelant d'un délai de rappel garanti et enregistre l'appel comme prioritaire pour un suivi humain dès l'ouverture de l'astreinte suivante.",
    },
    {
      question: "L'agent peut-il donner un tarif d'intervention d'urgence au téléphone ?",
      answer: "Il peut communiquer une fourchette indicative si l'entreprise l'a validée pour certains cas standards, mais il évite de donner un tarif définitif pour une intervention complexe non vue sur place. L'objectif est de rassurer l'appelant sur l'ordre de grandeur sans engager l'entreprise sur un montant qui pourrait varier selon les constatations du technicien.",
    },
    {
      question: "Comment l'adresse et les détails d'accès sont-ils transmis au technicien ?",
      answer: "L'agent collecte l'adresse complète, l'étage, le code d'accès et un point de repère si nécessaire, puis les répète à voix haute pour confirmation avant de les transmettre tels quels dans la notification envoyée à l'astreinte ou au technicien concerné, sans reformulation qui risquerait de faire perdre un détail utile sur le terrain.",
    },
    {
      question: "Un dispositif de ce type fonctionne-t-il aussi pour une petite structure avec un seul technicien ?",
      answer: "Oui, la logique de tri et de sécurité reste identique même avec une seule personne d'astreinte : l'agent décroche systématiquement, applique la grille de priorité et transfère ou notifie ce technicien unique selon la gravité, en évitant simplement les mécanismes de cascade entre plusieurs personnes qui ne s'appliquent qu'aux équipes plus grandes.",
    },
  ],
  relatedSlugs: ["transfert-appel-agent-vocal-ia", "accueil-telephonique-ia-artisan-batiment", "rappel-automatique-clients-ia"],
};
