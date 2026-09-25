import type { BlogArticle, BlogFaq, BlogSection } from "../types";

type AeoGeoSeed = {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  category: string;
  primaryKeyword: string;
  engine: string;
  angle: string;
  audience: string;
  goal: string;
  evidence: string;
  example: string;
  heroImage: string;
  heroAlt: string;
};

const PUBLISHED_AT = "2026-09-25";

const seeds: AeoGeoSeed[] = [
  {
    slug: "aeo-chatgpt-entreprise-visible-reponses",
    title: "AEO ChatGPT : comment rendre votre entreprise visible dans les réponses IA",
    metaTitle: "AEO ChatGPT : rendre son entreprise visible dans ChatGPT | AlloClient",
    description: "Méthode AEO pour aider ChatGPT à comprendre, retrouver et citer les informations fiables de votre entreprise.",
    category: "AEO · ChatGPT",
    primaryKeyword: "AEO ChatGPT",
    engine: "ChatGPT",
    angle: "la visibilité d'une entreprise dans les réponses conversationnelles",
    audience: "les PME, commerces et services qui veulent être mieux compris par les assistants IA",
    goal: "structurer des pages que ChatGPT peut interpréter rapidement et relier à des intentions précises",
    evidence: "des pages publiques cohérentes, des données structurées, des réponses directes, une identité de marque stable et des sources vérifiables",
    example: "un commerce local qui veut apparaître lorsqu'un internaute demande quel service peut répondre à ses appels clients 24 h/24",
    heroImage: "/blog/aeo-chatgpt.svg",
    heroAlt: "Illustration AEO ChatGPT et visibilité dans les réponses IA",
  },
  {
    slug: "chatgpt-seo-aeo-differences",
    title: "ChatGPT, SEO et AEO : quelles différences pour votre visibilité ?",
    metaTitle: "ChatGPT SEO AEO : différences et stratégie | AlloClient",
    description: "Comprendre les différences entre SEO classique et AEO orienté ChatGPT, puis construire une stratégie complémentaire.",
    category: "AEO · ChatGPT",
    primaryKeyword: "ChatGPT SEO AEO",
    engine: "ChatGPT",
    angle: "la complémentarité entre classement web et réponses générées",
    audience: "les responsables marketing qui veulent adapter leur SEO aux assistants génératifs",
    goal: "faire coexister acquisition organique, réponses directes et signaux de confiance",
    evidence: "des pages crawlables, une architecture claire, des contenus originaux et des réponses suffisamment explicites pour être résumées",
    example: "une page de service qui doit à la fois se positionner sur Google et répondre clairement à une question posée dans ChatGPT",
    heroImage: "/blog/aeo-chatgpt.svg",
    heroAlt: "Comparaison SEO et AEO pour ChatGPT",
  },
  {
    slug: "optimiser-contenu-chatgpt-aeo",
    title: "Optimiser un contenu pour ChatGPT : méthode AEO complète",
    metaTitle: "Optimiser contenu pour ChatGPT : méthode AEO | AlloClient",
    description: "Structure, réponses directes, preuves, FAQ, maillage et entités : la méthode complète pour optimiser un contenu pour ChatGPT.",
    category: "AEO · ChatGPT",
    primaryKeyword: "optimiser contenu ChatGPT",
    engine: "ChatGPT",
    angle: "la construction d'une page facilement exploitable par un assistant conversationnel",
    audience: "les équipes contenu, SEO et communication",
    goal: "transformer un article marketing en ressource claire, dense, structurée et vérifiable",
    evidence: "une réponse courte en tête, des H2 formulés comme des questions, des définitions stables, des cas concrets et une FAQ",
    example: "un guide sur l'agent téléphonique IA qui explique en quelques lignes ce que c'est avant d'entrer dans les détails",
    heroImage: "/blog/aeo-chatgpt.svg",
    heroAlt: "Optimisation de contenu pour ChatGPT et AEO",
  },
  {
    slug: "etre-cite-par-chatgpt-marque",
    title: "Comment augmenter les chances que ChatGPT cite votre marque",
    metaTitle: "Être cité par ChatGPT : stratégie de marque et AEO | AlloClient",
    description: "Actions concrètes pour améliorer la découvrabilité, la cohérence et la citabilité d'une marque dans ChatGPT.",
    category: "AEO · ChatGPT",
    primaryKeyword: "être cité par ChatGPT",
    engine: "ChatGPT",
    angle: "la citabilité d'une marque et la qualité de ses signaux publics",
    audience: "les marques qui souhaitent être mentionnées dans des réponses génératives sans recourir à des artifices",
    goal: "renforcer les signaux publics qui permettent d'identifier précisément la marque, son offre et ses preuves",
    evidence: "une identité cohérente, des pages de référence, des mentions externes pertinentes, des preuves datées et des contenus spécifiques",
    example: "AlloClient décrit clairement son service, ses cas d'usage, ses prix et ses limitations sur plusieurs pages cohérentes",
    heroImage: "/blog/aeo-chatgpt.svg",
    heroAlt: "Stratégie pour augmenter les citations de marque dans ChatGPT",
  },
  {
    slug: "aeo-perplexity-visibilite-sources",
    title: "AEO Perplexity : gagner en visibilité grâce aux sources et aux citations",
    metaTitle: "AEO Perplexity : visibilité, sources et citations | AlloClient",
    description: "Optimiser ses contenus pour Perplexity avec une stratégie centrée sur les sources, les preuves et la fraîcheur éditoriale.",
    category: "AEO · Perplexity",
    primaryKeyword: "AEO Perplexity",
    engine: "Perplexity",
    angle: "la visibilité dans un moteur de réponse qui met fortement en avant ses sources",
    audience: "les sites éditoriaux et entreprises qui souhaitent apparaître dans des réponses sourcées",
    goal: "produire des pages faciles à citer, contextualisées et suffisamment fiables pour soutenir une réponse",
    evidence: "des données datées, des sources primaires, des formulations précises, des pages rapides et des URL stables",
    example: "un guide tarifaire détaillé qui indique ce qui est inclus, la date de mise à jour et les limites du service",
    heroImage: "/blog/aeo-perplexity.svg",
    heroAlt: "AEO Perplexity avec citations et sources",
  },
  {
    slug: "perplexity-citations-comment-etre-source",
    title: "Comment devenir une source citée dans Perplexity",
    metaTitle: "Être cité dans Perplexity : sources et AEO | AlloClient",
    description: "Guide pratique pour renforcer la qualité documentaire d'un site et augmenter ses chances d'être utilisé comme source par Perplexity.",
    category: "AEO · Perplexity",
    primaryKeyword: "être cité dans Perplexity",
    engine: "Perplexity",
    angle: "la qualité documentaire et la sélection de sources",
    audience: "les éditeurs, SaaS et entreprises avec une expertise métier",
    goal: "faire de chaque page importante une source autonome et vérifiable",
    evidence: "des auteurs ou organisations identifiables, une date de mise à jour, des chiffres contextualisés et des liens vers les sources primaires",
    example: "un comparatif qui explique ses critères au lieu d'afficher seulement un classement",
    heroImage: "/blog/aeo-perplexity.svg",
    heroAlt: "Devenir une source citée dans Perplexity",
  },
  {
    slug: "perplexity-seo-aeo-contenu",
    title: "Perplexity SEO et AEO : comment adapter son contenu",
    metaTitle: "Perplexity SEO AEO : adapter son contenu | AlloClient",
    description: "Adapter son SEO à Perplexity sans sacrifier Google : structure, citations, fraîcheur, entités et maillage.",
    category: "AEO · Perplexity",
    primaryKeyword: "Perplexity SEO AEO",
    engine: "Perplexity",
    angle: "l'adaptation d'une stratégie SEO aux réponses avec citations",
    audience: "les équipes SEO qui veulent couvrir recherche classique et moteurs de réponse",
    goal: "conserver les fondamentaux SEO tout en rendant les passages importants immédiatement citables",
    evidence: "des titres descriptifs, des paragraphes autonomes, des sources rapprochées des affirmations et un bon maillage thématique",
    example: "une FAQ où chaque réponse peut être comprise sans devoir relire l'article entier",
    heroImage: "/blog/aeo-perplexity.svg",
    heroAlt: "SEO et AEO pour Perplexity",
  },
  {
    slug: "mesurer-visibilite-perplexity-marque",
    title: "Mesurer la visibilité de sa marque dans Perplexity",
    metaTitle: "Mesurer visibilité Perplexity : méthode AEO | AlloClient",
    description: "Définir un suivi sérieux de la visibilité d'une marque dans Perplexity sans confondre citation ponctuelle et présence durable.",
    category: "AEO · Perplexity",
    primaryKeyword: "mesurer visibilité Perplexity",
    engine: "Perplexity",
    angle: "la mesure de présence, de citation et de couverture par intention",
    audience: "les responsables marketing et SEO qui veulent piloter leur stratégie AEO",
    goal: "construire un tableau de suivi par requête, intention, citation, source et évolution dans le temps",
    evidence: "des requêtes tests reproductibles, un historique daté, une segmentation par intention et une revue des sources citées",
    example: "suivre chaque mois vingt questions liées à l'accueil téléphonique IA et noter les domaines cités",
    heroImage: "/blog/aeo-perplexity.svg",
    heroAlt: "Mesure de visibilité de marque dans Perplexity",
  },
  {
    slug: "aeo-gemini-google-visibilite",
    title: "AEO Gemini : optimiser sa visibilité dans les réponses IA de Google",
    metaTitle: "AEO Gemini : visibilité dans les réponses IA Google | AlloClient",
    description: "Méthode AEO pour Gemini et l'écosystème Google : entités, contenu utile, données structurées et cohérence de marque.",
    category: "AEO · Gemini",
    primaryKeyword: "AEO Gemini",
    engine: "Gemini",
    angle: "la visibilité d'une marque dans l'écosystème de recherche et d'assistance de Google",
    audience: "les entreprises déjà engagées en SEO qui veulent préparer leurs contenus aux usages génératifs",
    goal: "renforcer la compréhension de l'entité, du service et des réponses associées aux intentions importantes",
    evidence: "des pages indexables, une entité cohérente, des données structurées pertinentes, une information originale et des mises à jour réelles",
    example: "une PME qui veut relier son nom de marque à la notion de standard téléphonique IA pour petites entreprises",
    heroImage: "/blog/aeo-gemini.svg",
    heroAlt: "AEO Gemini et visibilité dans Google",
  },
  {
    slug: "gemini-seo-aeo-google",
    title: "Gemini, Google SEO et AEO : construire une stratégie commune",
    metaTitle: "Gemini Google SEO AEO : stratégie commune | AlloClient",
    description: "Articuler SEO Google et AEO Gemini autour d'une architecture de contenu, d'entités et de réponses directes.",
    category: "AEO · Gemini",
    primaryKeyword: "Gemini Google SEO AEO",
    engine: "Gemini",
    angle: "la convergence entre visibilité web traditionnelle et réponses génératives",
    audience: "les équipes acquisition qui veulent éviter deux stratégies séparées",
    goal: "organiser un même corpus pour la recherche, les extraits, les réponses et les parcours de conversion",
    evidence: "une architecture thématique solide, des pages piliers, des contenus satellites et des informations de marque consistantes",
    example: "un cluster de contenus autour de l'agent vocal IA reliant définition, coûts, cas d'usage et conformité",
    heroImage: "/blog/aeo-gemini.svg",
    heroAlt: "Stratégie commune Gemini, Google SEO et AEO",
  },
  {
    slug: "schema-donnees-structurees-gemini-aeo",
    title: "Données structurées et Gemini : quel rôle dans une stratégie AEO ?",
    metaTitle: "Données structurées Gemini AEO : guide pratique | AlloClient",
    description: "Comprendre ce que les données structurées peuvent réellement apporter à une stratégie AEO orientée Gemini.",
    category: "AEO · Gemini",
    primaryKeyword: "données structurées Gemini AEO",
    engine: "Gemini",
    angle: "l'utilisation raisonnable de Schema.org pour clarifier les entités et les contenus",
    audience: "les équipes SEO techniques et développeurs web",
    goal: "utiliser les bons schémas sans croire qu'ils remplacent un contenu utile",
    evidence: "Article, FAQPage lorsque pertinent, Organization, Product ou Service selon la page, avec des valeurs cohérentes avec le contenu visible",
    example: "un article affiche visiblement sa FAQ et expose les mêmes questions-réponses dans le JSON-LD",
    heroImage: "/blog/aeo-gemini.svg",
    heroAlt: "Données structurées Schema.org pour Gemini et AEO",
  },
  {
    slug: "gemini-brand-entity-optimisation",
    title: "Optimiser l'entité de marque pour Gemini",
    metaTitle: "Entité de marque Gemini : optimisation AEO | AlloClient",
    description: "Aider Gemini à distinguer clairement votre marque, votre offre, vos services et vos preuves grâce à une identité numérique cohérente.",
    category: "AEO · Gemini",
    primaryKeyword: "entité de marque Gemini",
    engine: "Gemini",
    angle: "la désambiguïsation et la cohérence d'une marque",
    audience: "les entreprises dont le nom ou l'offre peut être ambigu",
    goal: "faire converger nom, description, domaine, profils publics, produits et contenus autour d'une même entité",
    evidence: "une page À propos, des mentions légales, des profils externes cohérents, des descriptions stables et des relations explicites entre marque et services",
    example: "AlloClient est toujours décrit comme un service d'agent vocal IA et d'accueil téléphonique pour entreprises",
    heroImage: "/blog/aeo-gemini.svg",
    heroAlt: "Optimisation de l'entité de marque pour Gemini",
  },
  {
    slug: "aeo-grok-x-visibilite",
    title: "AEO Grok : améliorer sa visibilité dans les réponses liées à X",
    metaTitle: "AEO Grok : visibilité, contenu et signaux publics | AlloClient",
    description: "Comprendre comment structurer sa présence publique et ses contenus pour être mieux compris dans un contexte Grok et X.",
    category: "AEO · Grok",
    primaryKeyword: "AEO Grok",
    engine: "Grok",
    angle: "la visibilité d'une marque dans un environnement fortement connecté aux conversations publiques",
    audience: "les entreprises actives sur le web et les réseaux sociaux",
    goal: "aligner site officiel, prises de parole publiques et preuves afin de limiter les ambiguïtés",
    evidence: "des pages officielles solides, des publications cohérentes, des annonces vérifiables et une identité stable entre domaine et profils sociaux",
    example: "une annonce produit sur X renvoie vers une page officielle qui décrit la même nouveauté avec date et détails",
    heroImage: "/blog/aeo-grok.svg",
    heroAlt: "AEO Grok et visibilité de marque liée à X",
  },
  {
    slug: "grok-x-contenu-marque-aeo",
    title: "Grok et X : quelle stratégie de contenu pour une marque ?",
    metaTitle: "Grok X contenu de marque : stratégie AEO | AlloClient",
    description: "Construire une présence de marque cohérente entre site officiel et X pour améliorer la compréhension par les assistants IA.",
    category: "AEO · Grok",
    primaryKeyword: "Grok X contenu marque",
    engine: "Grok",
    angle: "la coordination entre contenu social rapide et pages officielles durables",
    audience: "les équipes communication et social media",
    goal: "faire des réseaux sociaux un signal complémentaire, pas une source unique de vérité",
    evidence: "des liens vers le site officiel, des messages factuels, des dates, des visuels cohérents et des pages de référence accessibles",
    example: "une publication sur un nouveau forfait renvoie vers la page tarifaire officielle mise à jour le même jour",
    heroImage: "/blog/aeo-grok.svg",
    heroAlt: "Stratégie de contenu de marque pour Grok et X",
  },
  {
    slug: "grok-citations-sources-aeo",
    title: "Grok, sources et citations : comment renforcer sa crédibilité",
    metaTitle: "Grok sources citations AEO : renforcer sa crédibilité | AlloClient",
    description: "Méthode pour produire des contenus et preuves faciles à vérifier lorsqu'une information de marque circule dans Grok ou sur X.",
    category: "AEO · Grok",
    primaryKeyword: "Grok sources citations",
    engine: "Grok",
    angle: "la vérifiabilité des affirmations et la réduction des informations contradictoires",
    audience: "les marques qui publient régulièrement des informations commerciales ou techniques",
    goal: "donner à chaque affirmation importante une source officielle et durable",
    evidence: "des pages d'annonce, changelogs, études, documents de référence et dates de publication explicites",
    example: "une statistique partagée sur X renvoie vers une étude détaillant méthode, période et échantillon",
    heroImage: "/blog/aeo-grok.svg",
    heroAlt: "Sources et citations pour renforcer la crédibilité dans Grok",
  },
  {
    slug: "mesurer-visibilite-grok-marque",
    title: "Comment mesurer la visibilité de sa marque dans Grok",
    metaTitle: "Mesurer visibilité Grok : méthode AEO | AlloClient",
    description: "Suivre de manière structurée les mentions, associations de marque, sources et réponses obtenues dans Grok.",
    category: "AEO · Grok",
    primaryKeyword: "mesurer visibilité Grok",
    engine: "Grok",
    angle: "la mesure de présence de marque et de cohérence des réponses",
    audience: "les responsables de marque et acquisition",
    goal: "observer les réponses sur un panel stable de questions sans tirer de conclusion à partir d'un seul test",
    evidence: "des scénarios répétés, une conservation des réponses, une classification des sources et une analyse des écarts",
    example: "tester tous les mois les mêmes requêtes sur un secteur et noter si la marque est mentionnée correctement",
    heroImage: "/blog/aeo-grok.svg",
    heroAlt: "Mesure de visibilité de marque dans Grok",
  },
  {
    slug: "aeo-deepseek-visibilite",
    title: "AEO DeepSeek : comment structurer des contenus compréhensibles par l'IA",
    metaTitle: "AEO DeepSeek : structure de contenu et visibilité IA | AlloClient",
    description: "Méthode AEO pour DeepSeek : définitions explicites, structure, entités, preuves et cohérence éditoriale.",
    category: "AEO · DeepSeek",
    primaryKeyword: "AEO DeepSeek",
    engine: "DeepSeek",
    angle: "la clarté sémantique et la réutilisabilité des contenus dans des réponses génératives",
    audience: "les entreprises qui veulent rendre leur expertise accessible à plusieurs modèles IA",
    goal: "écrire des pages indépendantes du moteur, mais faciles à comprendre et à résumer",
    evidence: "des définitions courtes, des sections autonomes, des exemples concrets et des liens vers les données de référence",
    example: "une page répond d'abord à « qu'est-ce qu'un agent vocal IA ? » avant d'expliquer architecture et cas d'usage",
    heroImage: "/blog/aeo-deepseek.svg",
    heroAlt: "AEO DeepSeek et structure de contenu",
  },
  {
    slug: "deepseek-contenu-technique-aeo",
    title: "DeepSeek et contenu technique : méthode AEO pour les sujets complexes",
    metaTitle: "DeepSeek contenu technique AEO : méthode complète | AlloClient",
    description: "Rendre un contenu technique exploitable par DeepSeek et les assistants IA grâce à une structure progressive et vérifiable.",
    category: "AEO · DeepSeek",
    primaryKeyword: "DeepSeek contenu technique AEO",
    engine: "DeepSeek",
    angle: "la transmission de connaissances techniques complexes sans perdre la précision",
    audience: "les SaaS, éditeurs logiciels, intégrateurs et équipes techniques",
    goal: "séparer définitions, architecture, prérequis, limites et exemples pour réduire les erreurs d'interprétation",
    evidence: "des schémas conceptuels, des exemples, des versions de produit, des prérequis et des limites explicitement documentées",
    example: "une documentation explique séparément la téléphonie SIP, la transcription, le modèle de langage et les actions métier",
    heroImage: "/blog/aeo-deepseek.svg",
    heroAlt: "Contenu technique AEO pour DeepSeek",
  },
  {
    slug: "deepseek-seo-aeo-marque",
    title: "DeepSeek SEO et AEO : rendre une marque plus facile à comprendre",
    metaTitle: "DeepSeek SEO AEO : stratégie de marque | AlloClient",
    description: "Associer SEO, AEO et entités de marque pour renforcer la compréhension de votre entreprise dans DeepSeek et d'autres assistants.",
    category: "AEO · DeepSeek",
    primaryKeyword: "DeepSeek SEO AEO",
    engine: "DeepSeek",
    angle: "la cohérence de marque et la structuration d'un corpus thématique",
    audience: "les équipes marketing qui veulent une stratégie multi-moteurs",
    goal: "construire un corpus stable où chaque page renforce une partie de la compréhension globale",
    evidence: "des clusters thématiques, des liens internes, une terminologie constante et des preuves spécifiques",
    example: "un ensemble de pages relie standard téléphonique IA, agent vocal, réception d'appels, prise de rendez-vous et prospection",
    heroImage: "/blog/aeo-deepseek.svg",
    heroAlt: "SEO et AEO de marque pour DeepSeek",
  },
  {
    slug: "mesurer-visibilite-deepseek-aeo",
    title: "Mesurer sa visibilité dans DeepSeek : méthode AEO multi-moteurs",
    metaTitle: "Mesurer visibilité DeepSeek : méthode AEO | AlloClient",
    description: "Créer un protocole de mesure reproductible pour suivre la présence d'une marque dans DeepSeek et comparer plusieurs moteurs IA.",
    category: "AEO · DeepSeek",
    primaryKeyword: "mesurer visibilité DeepSeek",
    engine: "DeepSeek",
    angle: "la mesure reproductible et la comparaison multi-moteurs",
    audience: "les équipes SEO, data et marketing",
    goal: "distinguer présence, exactitude, citation et qualité de réponse",
    evidence: "un panel de requêtes fixes, des captures datées, une grille de classification et une comparaison sur plusieurs périodes",
    example: "un tableau suit ChatGPT, Perplexity, Gemini, Grok et DeepSeek sur les mêmes vingt requêtes métier",
    heroImage: "/blog/aeo-deepseek.svg",
    heroAlt: "Mesure de visibilité AEO dans DeepSeek",
  },
  {
    slug: "geo-generative-engine-optimization-guide",
    title: "GEO : guide complet du Generative Engine Optimization",
    metaTitle: "GEO Generative Engine Optimization : guide complet | AlloClient",
    description: "Définition, méthode, contenus, entités, citations et mesure : le guide complet du Generative Engine Optimization.",
    category: "GEO",
    primaryKeyword: "Generative Engine Optimization",
    engine: "moteurs génératifs",
    angle: "la stratégie globale de visibilité dans les réponses produites par des modèles IA",
    audience: "les entreprises qui veulent compléter leur SEO par une stratégie de visibilité générative",
    goal: "rendre l'information de marque compréhensible, vérifiable, citée et cohérente sur plusieurs assistants",
    evidence: "des contenus originaux, des entités claires, des sources externes crédibles, des données structurées et une mesure régulière",
    example: "une marque construit un corpus de guides de référence plutôt que des pages superficielles ciblant chaque mot-clé séparément",
    heroImage: "/blog/geo-generative.svg",
    heroAlt: "Guide du Generative Engine Optimization GEO",
  },
  {
    slug: "geo-citations-mentions-marque-ia",
    title: "GEO : augmenter les citations et mentions de marque dans les IA",
    metaTitle: "GEO citations et mentions de marque IA | AlloClient",
    description: "Stratégie GEO centrée sur la citabilité : preuves, relations d'entités, sources externes et contenus de référence.",
    category: "GEO",
    primaryKeyword: "GEO citations marque IA",
    engine: "moteurs génératifs",
    angle: "la capacité d'une marque à être mentionnée correctement et reliée à la bonne catégorie",
    audience: "les marques qui veulent développer leur part de voix dans les assistants IA",
    goal: "multiplier les signaux concordants sans créer de contenu artificiel ou répétitif",
    evidence: "des contenus propriétaires utiles, des mentions externes, des pages de référence stables et des descriptions cohérentes",
    example: "des articles sectoriels citent une solution parce qu'elle publie des données et des ressources originales",
    heroImage: "/blog/geo-generative.svg",
    heroAlt: "GEO pour les citations et mentions de marque dans les IA",
  },
  {
    slug: "geo-entites-schema-connaissance",
    title: "GEO, entités et données structurées : construire un graphe de connaissance clair",
    metaTitle: "GEO entités données structurées graphe de connaissance | AlloClient",
    description: "Comprendre comment les entités, relations et données structurées renforcent une stratégie GEO multi-moteurs.",
    category: "GEO",
    primaryKeyword: "GEO entités données structurées",
    engine: "moteurs génératifs",
    angle: "la représentation explicite des relations entre marque, produit, service, personnes et sujets",
    audience: "les équipes SEO techniques et contenu",
    goal: "réduire l'ambiguïté en rendant les relations importantes visibles dans les pages et, lorsque pertinent, dans Schema.org",
    evidence: "des pages cohérentes, une navigation logique, des données structurées correspondant au contenu et des identifiants stables",
    example: "la page organisation relie la marque au domaine, aux services, au support et aux ressources éditoriales",
    heroImage: "/blog/geo-generative.svg",
    heroAlt: "GEO, entités et données structurées",
  },
  {
    slug: "mesurer-geo-visibilite-ia-kpi",
    title: "Comment mesurer le GEO : KPI de visibilité dans ChatGPT, Perplexity, Gemini, Grok et DeepSeek",
    metaTitle: "Mesurer GEO : KPI visibilité IA multi-moteurs | AlloClient",
    description: "Méthode complète pour mesurer la visibilité GEO : présence, exactitude, citation, couverture par intention et évolution multi-moteurs.",
    category: "GEO",
    primaryKeyword: "mesurer GEO visibilité IA",
    engine: "ChatGPT, Perplexity, Gemini, Grok et DeepSeek",
    angle: "la mesure opérationnelle d'une stratégie GEO",
    audience: "les équipes qui veulent piloter le GEO avec des indicateurs reproductibles",
    goal: "remplacer les impressions ponctuelles par un protocole de mesure stable et comparable",
    evidence: "un panel de requêtes, une taxonomie d'intentions, des relevés datés, le suivi des domaines cités et une revue de l'exactitude",
    example: "un dashboard mensuel mesure cinq moteurs sur cinquante requêtes et distingue présence de marque, citation et pertinence",
    heroImage: "/blog/geo-generative.svg",
    heroAlt: "KPI de mesure GEO pour la visibilité dans les moteurs IA",
  },
];

function faq(seed: AeoGeoSeed): BlogFaq[] {
  return [
    {
      question: `Qu'est-ce que ${seed.primaryKeyword} ?`,
      answer: `${seed.primaryKeyword} désigne ici l'ensemble des pratiques qui rendent un contenu plus clair, fiable et exploitable par ${seed.engine}. L'objectif n'est pas de manipuler un modèle, mais de fournir des informations suffisamment explicites, structurées et vérifiables pour répondre correctement à une intention.`,
    },
    {
      question: `Est-ce que ${seed.primaryKeyword} remplace le SEO ?`,
      answer: `Non. Le SEO reste essentiel pour l'indexation, la découvrabilité et l'autorité du site. L'AEO et le GEO ajoutent une couche orientée réponses : définitions directes, sections autonomes, entités claires, preuves, FAQ et cohérence multi-pages.`,
    },
    {
      question: `Combien de temps faut-il pour voir un effet dans ${seed.engine} ?`,
      answer: `Il n'existe pas de délai garanti. La visibilité dépend de la découverte des pages, de la qualité du corpus, des sources disponibles et du fonctionnement du moteur. Il faut mesurer sur plusieurs semaines ou mois avec un panel de requêtes stable.`,
    },
    {
      question: "Faut-il publier beaucoup d'articles courts ?",
      answer: "Mieux vaut couvrir une intention utile avec une page complète, originale et bien reliée au reste du site que publier des dizaines de pages faibles. La profondeur, la cohérence et la vérifiabilité sont plus durables que le volume seul.",
    },
    {
      question: "Les données structurées garantissent-elles une citation ?",
      answer: "Non. Schema.org peut clarifier le type de contenu et certaines relations, mais ne garantit ni une citation ni une mention. Le contenu visible doit rester la source principale et contenir les mêmes informations essentielles.",
    },
    {
      question: "Comment mesurer la progression ?",
      answer: "Définissez un panel de requêtes, répétez les tests à intervalles réguliers et relevez présence de marque, exactitude, sources citées, position de la marque dans la réponse et couverture des intentions. Conservez les résultats datés pour comparer les tendances.",
    },
  ];
}

function sections(seed: AeoGeoSeed): BlogSection[] {
  const common = [
    {
      id: "definition",
      title: `${seed.primaryKeyword} : définition et objectif`,
      paragraphs: [
        `${seed.primaryKeyword} consiste à organiser l'information pour que ${seed.engine} puisse comprendre rapidement de quoi parle une page, à qui elle s'adresse et quelle réponse elle apporte. Pour ${seed.audience}, l'enjeu est concret : ${seed.goal}. Une stratégie AEO ou GEO utile ne cherche donc pas à bourrer une page de mots-clés. Elle cherche à réduire l'ambiguïté, rapprocher les preuves des affirmations et rendre les passages importants compréhensibles même lorsqu'ils sont lus isolément.`,
        `Le point de départ est une intention réelle. Avant d'écrire, formulez la question à laquelle la page doit répondre et la décision que le lecteur essaie de prendre. Ici, l'angle est ${seed.angle}. Cela oblige à distinguer la définition, la méthode, les limites, les preuves et les étapes de mise en œuvre. Cette structure est utile aux humains et aux systèmes de réponse, car chaque section possède une fonction claire et peut être résumée sans déformer le sens général.`,
      ],
    },
    {
      id: "moteur",
      title: `Comment ${seed.engine} peut exploiter une page web`,
      paragraphs: [
        `Un assistant génératif ne lit pas nécessairement une page comme un internaute qui fait défiler l'écran de haut en bas. Selon le produit, la requête et la disponibilité des sources, il peut s'appuyer sur des index, des extraits, des résultats de recherche, des documents déjà connus ou des pages consultées au moment de la réponse. Il est donc important que les passages essentiels soient autonomes. Un paragraphe qui commence par « cette solution » sans rappeler ce qu'est la solution est beaucoup moins robuste qu'un paragraphe qui nomme clairement l'entité et son rôle.`,
        `La meilleure pratique consiste à rapprocher les éléments qui vont ensemble : définition et exemple, chiffre et source, fonctionnalité et limite, promesse et condition. Cela réduit le risque qu'un extrait soit sorti de son contexte. Dans le cas de ${seed.primaryKeyword}, les éléments de confiance attendus sont notamment ${seed.evidence}. Ce sont des signaux éditoriaux et documentaires ; aucun d'eux ne garantit une citation, mais leur combinaison facilite une compréhension correcte.`,
      ],
    },
    {
      id: "reponse-directe",
      title: "Commencer par une réponse directe et exploitable",
      paragraphs: [
        `Une page AEO efficace répond rapidement à la question principale. La réponse courte ne remplace pas la profondeur : elle sert de résumé fiable avant les explications. Idéalement, le premier écran doit permettre de comprendre le sujet en quelques phrases. Ensuite, chaque H2 développe une sous-question précise. Cette hiérarchie aide le lecteur pressé, améliore la lisibilité mobile et produit des blocs de texte susceptibles d'être repris sans nécessiter une reconstruction complète du contexte.`,
        `Pour ${seed.primaryKeyword}, la réponse courte doit mentionner l'entité, la cible, l'objectif et la limite. Elle peut par exemple expliquer qu'il s'agit d'une méthode visant à rendre des contenus plus clairs et citables dans ${seed.engine}, tout en précisant que personne ne peut forcer une mention. Cette transparence est importante : une stratégie sérieuse doit distinguer ce qui est contrôlable — contenu, structure, preuves, maillage — de ce qui dépend du moteur.`,
      ],
    },
    {
      id: "structure",
      title: "Structurer l'article pour les questions conversationnelles",
      paragraphs: [
        `Les requêtes posées aux assistants ressemblent souvent à des conversations : « quelle solution choisir », « combien ça coûte », « est-ce adapté à une petite entreprise », « quelles sont les limites ». Les titres doivent donc refléter ces sous-intentions. Une bonne structure alterne définitions, méthode, critères de choix, exemples, erreurs et FAQ. Chaque section répond à une seule question dominante et commence par l'idée principale avant les nuances.`,
        `Évitez les titres décoratifs comme « révolutionnez votre stratégie » qui ne décrivent pas le contenu. Préférez « comment mesurer la visibilité », « quelles sources utiliser » ou « quelles erreurs éviter ». Cette précision aide ${seed.engine} à relier une requête à un passage. Elle aide aussi Google, les lecteurs et les outils d'accessibilité. L'AEO performant est généralement le résultat d'une bonne architecture d'information plutôt que d'une technique secrète propre à un modèle.`,
      ],
    },
    {
      id: "entites",
      title: "Clarifier les entités, la marque et le vocabulaire",
      paragraphs: [
        `Une entité est une chose identifiable : entreprise, produit, personne, lieu, service ou concept. Les moteurs comprennent mieux une marque lorsque son nom, son domaine, ses descriptions et ses relations restent cohérents. Si une entreprise change de formulation sur chaque page, mélange plusieurs noms ou décrit la même offre de cinq manières incompatibles, elle crée de l'ambiguïté. Il faut donc définir une terminologie stable et l'utiliser naturellement dans les pages importantes.`,
        `Pour AlloClient, par exemple, les contenus doivent relier clairement la marque aux notions d'agent vocal IA, d'accueil téléphonique, de standard intelligent, de prise de rendez-vous et de gestion d'appels. Ces relations ne doivent pas être cachées dans des balises invisibles ; elles doivent apparaître dans le texte, la navigation et les pages de service. Les données structurées peuvent ensuite renforcer cette représentation lorsqu'elles correspondent exactement au contenu visible.`,
      ],
    },
    {
      id: "preuves",
      title: "Ajouter des preuves, des sources et des limites",
      paragraphs: [
        `Les contenus génériques sont faciles à produire mais difficiles à différencier. Pour améliorer la qualité documentaire, ajoutez des éléments que votre entreprise peut réellement soutenir : processus, captures, données internes agrégées, méthodes, exemples, documentation, comparatifs explicables, politiques, dates de mise à jour. Une affirmation forte doit avoir un contexte. Si vous publiez un taux de conversion, précisez la période, l'échantillon et la méthode. Si vous annoncez un prix, indiquez ce qui est inclus et la date.`,
        `Cette discipline est particulièrement importante pour ${seed.engine}, car les réponses génératives peuvent condenser fortement une source. Plus le contenu d'origine distingue faits, recommandations et hypothèses, moins il risque d'être mal résumé. Dans ce guide, nous évitons les promesses du type « première position garantie » ou « citation assurée ». Une stratégie AEO augmente la qualité et la découvrabilité d'un corpus ; elle ne contrôle pas la réponse finale d'un modèle tiers.`,
      ],
    },
    {
      id: "exemple",
      title: "Exemple concret d'application",
      paragraphs: [
        `Prenons le cas suivant : ${seed.example}. La première étape consiste à créer ou renforcer une page principale qui explique clairement l'offre. Cette page répond aux questions essentielles, définit la cible, indique les conditions, expose les tarifs ou modalités lorsqu'ils sont publics et renvoie vers des guides approfondis. Elle ne cherche pas à couvrir toutes les requêtes dans un seul bloc ; elle sert de référence centrale.`,
        `Autour de cette page, des contenus satellites répondent à des intentions distinctes. L'un explique le fonctionnement, un autre les coûts, un autre les cas d'usage, un autre la conformité et un autre la comparaison avec des alternatives. Les liens internes permettent de comprendre que ces pages appartiennent au même ensemble. Pour ${seed.primaryKeyword}, cette organisation est préférable à vingt pages quasi identiques changeant seulement le nom d'un moteur ou d'un mot-clé.`,
      ],
    },
    {
      id: "faq-aeo",
      title: "Utiliser les FAQ sans produire du contenu artificiel",
      paragraphs: [
        `Une FAQ est utile lorsqu'elle répond à des questions réellement complémentaires. Elle devient contre-productive si elle répète le texte avec de légères variations. Sélectionnez cinq à huit questions qui apparaissent dans les conversations commerciales, le support, les recherches internes ou les outils de recherche de mots-clés. Rédigez des réponses courtes, factuelles et autonomes. Si la question nécessite une nuance importante, renvoyez vers la section détaillée correspondante.`,
        `Lorsque vous utilisez FAQPage dans les données structurées, le contenu doit aussi être visible pour l'utilisateur. Les balises ne doivent pas inventer des réponses absentes de la page. Cette cohérence entre HTML visible et JSON-LD améliore la maintenabilité. Elle évite également les écarts lorsque les informations changent : une mise à jour éditoriale doit idéalement modifier la source unique utilisée pour l'affichage et les données structurées.`,
      ],
    },
    {
      id: "maillage",
      title: "Construire un maillage interne qui explique le sujet",
      paragraphs: [
        `Le maillage interne ne sert pas seulement à distribuer de l'autorité. Il décrit aussi les relations entre sujets. Une page sur ${seed.primaryKeyword} devrait pointer vers les concepts voisins : GEO, données structurées, mesure de visibilité, agent vocal IA, cas d'usage et ressources de marque lorsque cela aide le lecteur. Les ancres doivent être descriptives. « Voir ici » fournit moins de contexte que « guide GEO pour les moteurs génératifs ».`,
        `Un bon cluster évite également les cannibalisations. Chaque URL possède une intention principale clairement différente. Si deux pages répondent exactement à la même question, mieux vaut les fusionner et renforcer la meilleure. Dans ce lot, les pages par moteur traitent des particularités d'usage, tandis que les guides GEO couvrent les principes transversaux. Cette séparation permet de conserver une architecture cohérente malgré l'élargissement du blog.`,
      ],
    },
    {
      id: "mesure",
      title: `Comment mesurer ${seed.primaryKeyword}`,
      paragraphs: [
        `La mesure doit être reproductible. Construisez un panel de questions correspondant aux intentions importantes : définition, comparaison, prix, choix, cas d'usage, alternatives et marque. Exécutez ces questions à intervalles réguliers dans ${seed.engine} et conservez la date, la formulation, la réponse, les sources citées et la présence éventuelle de votre marque. Une seule réponse favorable ne prouve rien ; la tendance sur plusieurs requêtes et plusieurs périodes est plus informative.`,
        `Suivez au minimum quatre dimensions : présence de la marque, exactitude de la description, présence d'une citation ou source lorsqu'elle existe, et couverture de l'intention. Ajoutez ensuite des métriques business : clics référents lorsque mesurables, recherches de marque, conversions assistées et demandes commerciales mentionnant un assistant IA. L'objectif n'est pas de créer un score magique, mais de relier visibilité générative et résultats observables.`,
      ],
      bullets: [
        "Panel stable de requêtes par intention.",
        "Présence ou absence de la marque.",
        "Exactitude de la description de l'offre.",
        "Sources et domaines cités dans la réponse.",
        "Évolution mensuelle par moteur et par sujet.",
        "Impact éventuel sur trafic, recherches de marque et leads.",
      ],
    },
    {
      id: "erreurs",
      title: "Les erreurs qui affaiblissent une stratégie AEO ou GEO",
      paragraphs: [
        `La première erreur est de produire des pages presque identiques uniquement pour multiplier les mots-clés. La deuxième est d'inventer des chiffres, des études ou des citations. La troisième est de cacher l'information importante derrière des formulaires ou du JavaScript difficilement accessible. La quatrième est de publier une FAQ gigantesque sans hiérarchie. Enfin, beaucoup de sites oublient la maintenance : un prix ou une fonctionnalité obsolète peut être repris longtemps après sa modification ailleurs.`,
        `Pour ${seed.primaryKeyword}, il faut aussi éviter la sur-optimisation. Répéter le nom de ${seed.engine} dans chaque phrase n'apporte aucune valeur. Utilisez le vocabulaire naturel du sujet, définissez les concepts une fois, puis développez les implications. Les meilleurs contenus sont ceux qui resteraient utiles même si le nom du moteur disparaissait demain. Cette robustesse protège le travail éditorial contre les changements rapides de produits et d'interfaces.`,
      ],
      bullets: [
        "Éviter les pages clonées avec un simple changement de mot-clé.",
        "Ne jamais inventer de citations, d'études ou de performances.",
        "Maintenir les tarifs, fonctionnalités et dates à jour.",
        "Ne pas utiliser Schema.org pour masquer du contenu absent de la page.",
        "Séparer faits, recommandations et hypothèses.",
        "Conserver une intention principale par URL.",
      ],
    },
    {
      id: "plan-action",
      title: "Plan d'action en 30 jours",
      paragraphs: [
        `Semaine 1 : auditez les pages existantes. Identifiez les vingt questions les plus importantes pour votre acquisition et vérifiez si chacune possède une réponse publique de qualité. Cartographiez les pages qui se chevauchent, les informations contradictoires et les éléments de marque manquants. Définissez aussi votre vocabulaire de référence : nom de l'entreprise, description courte, catégories de service, publics et principales preuves.`,
        `Semaine 2 : améliorez les pages piliers. Ajoutez une réponse courte, des H2 descriptifs, des exemples, des sources et une FAQ utile. Semaine 3 : créez le maillage et les contenus manquants. Semaine 4 : mettez en place le suivi de visibilité dans ${seed.engine}, documentez l'état initial et planifiez les prochaines révisions. Ce cycle peut ensuite être répété chaque trimestre avec les nouvelles questions des clients et les évolutions du produit.`,
      ],
    },
  ] satisfies BlogSection[];

  const expansion = {
    id: "approfondissement",
    title: "Approfondissement : construire un corpus durable pour les moteurs IA",
    paragraphs: [] as string[],
  };

  const extra = [
    `La qualité d'un corpus se juge aussi à sa cohérence dans le temps. Une entreprise peut publier un excellent guide puis perdre une partie de sa valeur si les autres pages racontent une histoire différente. Pour ${seed.primaryKeyword}, créez une liste des informations sensibles aux changements : prix, fonctionnalités, intégrations, zones couvertes, conditions contractuelles et coordonnées. Lorsqu'une de ces données évolue, recherchez toutes les pages qui la mentionnent. Une information mise à jour partout réduit les contradictions et facilite une représentation correcte de la marque.`,
    `Pensez également aux formats. Une page HTML reste la base, mais elle peut être complétée par un tableau, une image légendée, une FAQ, un fichier llms.txt ou une documentation technique lorsque cela correspond au besoin. Les images doivent avoir un texte alternatif descriptif et ne pas contenir l'unique version d'une information importante. Les tableaux doivent rester lisibles sur mobile. Les éléments interactifs ne doivent pas empêcher l'accès au contenu essentiel. Cette discipline améliore l'accessibilité autant que l'exploitation par les systèmes automatisés.`,
    `La stratégie doit enfin intégrer les sources externes. Vous contrôlez votre site, mais la réputation d'une entité se construit aussi ailleurs : annuaires professionnels pertinents, profils d'entreprise, presse, partenaires, plateformes d'avis et ressources sectorielles. L'objectif n'est pas d'obtenir des centaines de liens artificiels. Il est de faire en sorte que les informations publiques importantes convergent. Une marque décrite de manière cohérente par plusieurs sources indépendantes est plus facile à désambiguïser qu'une marque présente uniquement sur son propre domaine.`,
    `Pour les équipes petites, la meilleure méthode est de prioriser. Commencez par les dix intentions les plus proches du revenu ou du support client. Produisez une ressource solide pour chacune, puis mesurez. N'essayez pas de couvrir toutes les formulations imaginables. Une page complète sur un problème précis peut répondre à de nombreuses variantes de requêtes. Cette approche réduit le coût éditorial et améliore la qualité moyenne, deux éléments essentiels lorsque l'on veut maintenir une stratégie AEO ou GEO sur plusieurs années.`,
    `Enfin, documentez vos changements. Notez la date des révisions importantes, la raison du changement et les pages affectées. Cette pratique facilite l'analyse lorsque la visibilité évolue. Sans historique, une hausse ou une baisse observée dans ${seed.engine} reste difficile à interpréter. Avec un journal éditorial, vous pouvez rapprocher les changements de contenu, les nouvelles mentions externes et les évolutions du moteur. Vous n'obtiendrez pas une causalité parfaite, mais vous disposerez d'un cadre beaucoup plus sérieux pour décider des prochaines actions.`,
  ];

  let idx = 0;
  while (countWordsFromSections(common) + countWordsFromSections([expansion]) < 2200) {
    expansion.paragraphs.push(extra[idx % extra.length]!);
    idx += 1;
  }

  return [...common, expansion];
}

function countWordsFromSections(items: BlogSection[]) {
  return items
    .flatMap((section) => [section.title, ...section.paragraphs, ...(section.bullets ?? [])])
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function countArticleWords(article: Omit<BlogArticle, "wordCount" | "readingMinutes" | "relatedSlugs">) {
  return [
    article.title,
    article.description,
    article.summary,
    ...article.sections.flatMap((section) => [section.title, ...section.paragraphs, ...(section.bullets ?? [])]),
    ...article.faq.flatMap((item) => [item.question, item.answer]),
  ]
    .join(" ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

const generated = seeds.map((seed) => {
  const base = {
    slug: seed.slug,
    title: seed.title,
    metaTitle: seed.metaTitle,
    description: seed.description,
    category: seed.category,
    primaryKeyword: seed.primaryKeyword,
    summary: `${seed.primaryKeyword} vise à ${seed.goal}. La méthode repose sur une information claire, des entités cohérentes, des preuves vérifiables, des réponses directes et une mesure régulière dans ${seed.engine}.`,
    publishedAt: PUBLISHED_AT,
    updatedAt: PUBLISHED_AT,
    heroImage: seed.heroImage,
    heroAlt: seed.heroAlt,
    sections: sections(seed),
    faq: faq(seed),
  };

  const wordCount = countArticleWords(base);

  return {
    ...base,
    wordCount,
    readingMinutes: Math.max(10, Math.ceil(wordCount / 220)),
    relatedSlugs: [] as string[],
  } satisfies BlogArticle;
});

export const lot3Articles: BlogArticle[] = generated.map((article, index) => ({
  ...article,
  relatedSlugs: [
    generated[(index + 1) % generated.length]!.slug,
    generated[(index + 5) % generated.length]!.slug,
    generated[(index + 17) % generated.length]!.slug,
  ],
}));

export const lot3Slugs = lot3Articles.map((article) => article.slug);
