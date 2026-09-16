/**
 * Données de démonstration typées pour AlloClient.
 * Aucune base de données : toute l'application lit ce fichier.
 */

export type CallStatus = "traite" | "transfere" | "manque" | "rappel";
export type CallOutcome =
  | "Rendez-vous pris"
  | "Renseignement donné"
  | "Transfert humain"
  | "Message laissé"
  | "Devis demandé";

export interface TranscriptLine {
  at: string; // horodatage relatif mm:ss
  speaker: "agent" | "client";
  text: string;
}

export interface CallRecord {
  id: string;
  date: string; // ISO
  caller: string;
  callerName: string | null;
  durationSec: number;
  status: CallStatus;
  outcome: CallOutcome;
  summary: string;
  tags: string[];
  sentiment: "positif" | "neutre" | "negatif";
  transcript: TranscriptLine[];
}

export interface DemoScenario {
  id: string;
  label: string;
  description: string;
  lines: { speaker: "agent" | "client"; text: string; delayMs: number }[];
  result: string;
}

export interface AudioSample {
  id: string;
  voice: string;
  language: string;
  tone: string;
  durationSec: number;
  transcript: string;
  waveform: number[];
}

export interface PricingPlan {
  id: string;
  name: string;
  monthly: number;
  yearly: number;
  tagline: string;
  minutes: string;
  features: string[];
  highlighted: boolean;
}

export interface Feature {
  id: string;
  title: string;
  description: string;
  icon: "phone" | "calendar" | "brain" | "shield" | "chart" | "plug";
}

export interface Testimonial {
  id: string;
  name: string;
  role: string;
  quote: string;
  initials: string;
  metric: string;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface Integration {
  id: string;
  name: string;
  category: "Agenda" | "CRM" | "Messagerie" | "Développeur";
  description: string;
  connected: boolean;
}

export interface BusinessHour {
  day: string;
  open: boolean;
  from: string;
  to: string;
}

export interface FaqEntry {
  id: string;
  question: string;
  answer: string;
}

export interface TransferRule {
  id: string;
  label: string;
  number: string;
  condition: string;
}

export interface AgentConfig {
  agentName: string;
  companyName: string;
  greeting: string;
  hours: BusinessHour[];
  knowledge: FaqEntry[];
  transfers: TransferRule[];
  voiceId: string;
  speed: number;
  language: string;
  fallbackToVoicemail: boolean;
  smsRecap: boolean;
}

export interface VoiceOption {
  id: string;
  label: string;
  description: string;
}

export interface ActivityPoint {
  day: string;
  appels: number;
  rdv: number;
}

export const scenarios: DemoScenario[] = [
  {
    id: "rdv",
    label: "Prise de rendez-vous",
    description: "Un patient veut un créneau cette semaine.",
    result: "Rendez-vous confirmé jeudi 14h30 et ajouté à l'agenda.",
    lines: [
      { speaker: "agent", text: "Cabinet Saint-Germain, bonjour ! Je suis Léa, l'assistante. Que puis-je faire pour vous ?", delayMs: 1200 },
      { speaker: "client", text: "Bonjour, j'aimerais un rendez-vous cette semaine si possible.", delayMs: 1800 },
      { speaker: "agent", text: "Bien sûr. Il me reste jeudi à 14h30 ou vendredi à 9h15. Lequel vous convient ?", delayMs: 2000 },
      { speaker: "client", text: "Jeudi 14h30, c'est parfait.", delayMs: 1500 },
      { speaker: "agent", text: "C'est noté. À quel nom, s'il vous plaît ?", delayMs: 1400 },
      { speaker: "client", text: "Camille Roussel.", delayMs: 1200 },
      { speaker: "agent", text: "Merci Madame Roussel. Vous recevez un SMS de confirmation dans une minute. Bonne journée !", delayMs: 2200 },
    ],
  },
  {
    id: "horaires",
    label: "Question sur les horaires",
    description: "Un appelant vérifie les horaires et l'adresse.",
    result: "Renseignement donné, aucune interruption de votre équipe.",
    lines: [
      { speaker: "agent", text: "Garage Delmas, bonjour, je suis Marc, l'assistant téléphonique.", delayMs: 1200 },
      { speaker: "client", text: "Vous êtes ouverts samedi matin ?", delayMs: 1500 },
      { speaker: "agent", text: "Oui, le samedi de 8h à 12h30, et du lundi au vendredi de 8h à 18h.", delayMs: 2000 },
      { speaker: "client", text: "Et vous êtes où exactement ?", delayMs: 1300 },
      { speaker: "agent", text: "Au 12 rue des Ateliers, à Lyon 7e, parking gratuit devant l'atelier.", delayMs: 2100 },
      { speaker: "client", text: "Super, merci !", delayMs: 1100 },
      { speaker: "agent", text: "Avec plaisir. Je vous envoie l'adresse par SMS. Bonne journée !", delayMs: 1800 },
    ],
  },
  {
    id: "transfert",
    label: "Urgence et transfert",
    description: "Un appel urgent est escaladé vers un humain.",
    result: "Transfert vers l'astreinte en 14 secondes.",
    lines: [
      { speaker: "agent", text: "Plomberie Ravel, bonjour, je suis Iris. En quoi puis-je vous aider ?", delayMs: 1200 },
      { speaker: "client", text: "J'ai une fuite d'eau importante dans ma cuisine, c'est urgent !", delayMs: 2000 },
      { speaker: "agent", text: "Je comprends, je traite cela en priorité. Avez-vous pu couper l'arrivée d'eau ?", delayMs: 2100 },
      { speaker: "client", text: "Oui, je viens de le faire.", delayMs: 1300 },
      { speaker: "agent", text: "Parfait. Je vous mets en relation immédiatement avec le technicien d'astreinte. Ne quittez pas.", delayMs: 2200 },
      { speaker: "client", text: "Merci beaucoup.", delayMs: 1000 },
    ],
  },
];

export const audioSamples: AudioSample[] = [
  {
    id: "lea",
    voice: "Léa",
    language: "Français",
    tone: "Chaleureuse, cabinet médical",
    durationSec: 12,
    transcript:
      "Cabinet Saint-Germain, bonjour ! Je peux vous proposer un créneau dès jeudi après-midi si cela vous convient.",
    waveform: [12, 28, 44, 62, 38, 70, 55, 82, 46, 66, 30, 58, 74, 40, 24, 52, 68, 36, 20, 48],
  },
  {
    id: "marc",
    voice: "Marc",
    language: "Français",
    tone: "Posée, artisan et commerce",
    durationSec: 10,
    transcript:
      "Garage Delmas, bonjour. Nous sommes ouverts du lundi au vendredi de 8h à 18h, et le samedi matin.",
    waveform: [20, 40, 30, 66, 52, 78, 34, 60, 44, 72, 26, 50, 64, 38, 56, 30, 70, 42, 22, 58],
  },
  {
    id: "iris",
    voice: "Iris",
    language: "Français",
    tone: "Dynamique, service client",
    durationSec: 11,
    transcript:
      "Je comprends l'urgence : je vous mets en relation avec un technicien disponible tout de suite.",
    waveform: [34, 58, 26, 74, 46, 62, 80, 38, 54, 28, 68, 48, 76, 32, 60, 44, 24, 66, 50, 36],
  },
  {
    id: "noah",
    voice: "Noah",
    language: "Anglais",
    tone: "Neutre, clientèle internationale",
    durationSec: 9,
    transcript:
      "Thank you for calling. I can book you an appointment on Thursday at 2:30 pm if that works for you.",
    waveform: [18, 46, 60, 32, 70, 42, 56, 78, 28, 64, 38, 52, 72, 34, 48, 26, 62, 40, 56, 30],
  },
];

export const features: Feature[] = [
  {
    id: "repondre",
    title: "Répond à 100 % des appels",
    description:
      "Jour, nuit, week-end, heures de pointe : aucun appel ne sonne dans le vide, même quand dix personnes appellent en même temps.",
    icon: "phone",
  },
  {
    id: "agenda",
    title: "Prend les rendez-vous",
    description:
      "L'agent propose des créneaux réellement libres, confirme par SMS et écrit directement dans votre agenda.",
    icon: "calendar",
  },
  {
    id: "metier",
    title: "Connaît votre métier",
    description:
      "Tarifs, adresses, délais, conditions : votre base de connaissances alimente les réponses, mot pour mot.",
    icon: "brain",
  },
  {
    id: "transfert",
    title: "Escalade au bon moment",
    description:
      "Urgence, client VIP, demande complexe : l'appel part vers la bonne personne avec le contexte déjà résumé.",
    icon: "shield",
  },
  {
    id: "analyse",
    title: "Transcrit et analyse",
    description:
      "Chaque appel devient une fiche lisible : résumé, transcription horodatée, étiquettes et ressenti du client.",
    icon: "chart",
  },
  {
    id: "integrations",
    title: "S'branche à vos outils",
    description:
      "Agenda, CRM, messagerie et webhooks : les informations arrivent là où votre équipe travaille déjà.",
    icon: "plug",
  },
];

export const steps = [
  {
    id: "1",
    title: "Décrivez votre activité",
    description: "Horaires, prestations, questions fréquentes, personnes à joindre. Dix minutes suffisent.",
  },
  {
    id: "2",
    title: "Choisissez la voix",
    description: "Écoutez les voix disponibles, ajustez le débit et le message d'accueil jusqu'au bon ton.",
  },
  {
    id: "3",
    title: "Recevez vos appels",
    description: "Votre numéro est relié à l'agent. Vous suivez tout depuis l'espace client, en direct.",
  },
];

export const plans: PricingPlan[] = [
  {
    id: "essentiel",
    name: "Essentiel",
    monthly: 79,
    yearly: 790,
    tagline: "Pour les indépendants et petits cabinets.",
    minutes: "300 minutes incluses / mois",
    features: [
      "1 agent vocal, 1 numéro",
      "Transcriptions et résumés d'appel",
      "Horaires et FAQ personnalisés",
      "Confirmation par SMS",
      "Support par e-mail",
    ],
    highlighted: false,
  },
  {
    id: "pro",
    name: "Pro",
    monthly: 189,
    yearly: 1890,
    tagline: "Pour les équipes qui reçoivent beaucoup d'appels.",
    minutes: "1 200 minutes incluses / mois",
    features: [
      "3 agents vocaux, appels simultanés illimités",
      "Prise de rendez-vous dans l'agenda",
      "Règles de transfert avancées",
      "Intégrations CRM et messagerie",
      "Statistiques et export CSV",
      "Support prioritaire",
    ],
    highlighted: true,
  },
  {
    id: "entreprise",
    name: "Entreprise",
    monthly: 449,
    yearly: 4490,
    tagline: "Multi-sites, volumes élevés, exigences internes.",
    minutes: "4 000 minutes incluses / mois",
    features: [
      "Agents illimités et multi-établissements",
      "Voix personnalisée sur mesure",
      "Webhooks et API complète",
      "Hébergement des données en Europe",
      "Accompagnement au démarrage",
      "Interlocuteur dédié",
    ],
    highlighted: false,
  },
];

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    name: "Camille Roussel",
    role: "Cabinet dentaire, Bordeaux",
    initials: "CR",
    metric: "+38 % de rendez-vous confirmés",
    quote:
      "Le secrétariat ne court plus après le téléphone. Les patients ont une réponse immédiate, même à 21h, et les créneaux se remplissent tout seuls.",
  },
  {
    id: "t2",
    name: "Yanis Delmas",
    role: "Garage automobile, Lyon",
    initials: "YD",
    metric: "0 appel manqué en 3 mois",
    quote:
      "Avant, on ratait quinze appels par jour quand on était sous les voitures. Aujourd'hui tout est noté, résumé, et je rappelle seulement ce qui compte.",
  },
  {
    id: "t3",
    name: "Sofia Benali",
    role: "Agence immobilière, Marseille",
    initials: "SB",
    metric: "6 h par semaine récupérées",
    quote:
      "Les questions répétitives sur les horaires et les visites partent à l'agent. Mes conseillers se concentrent enfin sur les vrais dossiers.",
  },
];

export const faq: FaqItem[] = [
  {
    id: "f1",
    question: "Est-ce que mes clients comprennent qu'ils parlent à une IA ?",
    answer:
      "L'agent se présente comme assistant de votre entreprise. Vous choisissez le niveau de transparence dans le message d'accueil, et la voix reste naturelle avec des temps de réponse inférieurs à une seconde.",
  },
  {
    id: "f2",
    question: "Que se passe-t-il si l'agent ne sait pas répondre ?",
    answer:
      "Il applique vos règles : transfert vers la bonne personne, prise de message, ou proposition de rappel. Vous recevez immédiatement le résumé de l'échange.",
  },
  {
    id: "f3",
    question: "Faut-il changer de numéro de téléphone ?",
    answer:
      "Non. Vous gardez votre numéro et vous choisissez quand l'agent répond : tout le temps, en dehors des horaires, ou seulement après quelques sonneries.",
  },
  {
    id: "f4",
    question: "Où sont stockés les enregistrements et transcriptions ?",
    answer:
      "Sur des serveurs situés en Europe, avec une durée de conservation que vous réglez vous-même. Vous pouvez supprimer un appel à tout moment.",
  },
  {
    id: "f5",
    question: "Combien de temps prend la mise en place ?",
    answer:
      "Comptez une demi-journée : description de l'activité, réglage de la voix, test en conditions réelles, puis mise en service.",
  },
  {
    id: "f6",
    question: "Cette démonstration passe-t-elle de vrais appels ?",
    answer:
      "Pas encore. Cette version montre l'expérience complète avec des données de démonstration. La téléphonie en direct, les comptes clients et le paiement arrivent dans la phase suivante.",
  },
];

export const voices: VoiceOption[] = [
  { id: "lea", label: "Léa — chaleureuse", description: "Voix féminine posée, idéale santé et bien-être." },
  { id: "marc", label: "Marc — rassurante", description: "Voix masculine grave, artisans et commerces." },
  { id: "iris", label: "Iris — dynamique", description: "Voix féminine énergique, service client." },
  { id: "noah", label: "Noah — bilingue", description: "Français et anglais, clientèle internationale." },
];

export const defaultAgentConfig: AgentConfig = {
  agentName: "Léa",
  companyName: "Cabinet Saint-Germain",
  greeting:
    "Cabinet Saint-Germain, bonjour ! Je suis Léa, l'assistante du cabinet. Que puis-je faire pour vous ?",
  hours: [
    { day: "Lundi", open: true, from: "08:30", to: "18:30" },
    { day: "Mardi", open: true, from: "08:30", to: "18:30" },
    { day: "Mercredi", open: true, from: "08:30", to: "18:30" },
    { day: "Jeudi", open: true, from: "08:30", to: "19:00" },
    { day: "Vendredi", open: true, from: "08:30", to: "17:00" },
    { day: "Samedi", open: true, from: "09:00", to: "12:30" },
    { day: "Dimanche", open: false, from: "09:00", to: "12:00" },
  ],
  knowledge: [
    {
      id: "k1",
      question: "Quels sont vos tarifs pour une première consultation ?",
      answer: "La première consultation est à 60 €, remboursée en partie par l'Assurance maladie.",
    },
    {
      id: "k2",
      question: "Où se trouve le cabinet et comment se garer ?",
      answer: "Au 8 rue Saint-Germain, Bordeaux. Parking Victoire à 150 mètres, tramway ligne B.",
    },
    {
      id: "k3",
      question: "Acceptez-vous les nouveaux patients ?",
      answer: "Oui, avec un délai moyen de dix jours pour un premier rendez-vous.",
    },
  ],
  transfers: [
    { id: "t1", label: "Urgences", number: "+33 5 56 12 34 56", condition: "L'appelant signale une urgence" },
    { id: "t2", label: "Comptabilité", number: "+33 5 56 12 34 78", condition: "Question de facturation ou devis" },
    { id: "t3", label: "Direction", number: "+33 6 12 34 56 78", condition: "Demande presse ou partenariat" },
  ],
  voiceId: "lea",
  speed: 1,
  language: "Français",
  fallbackToVoicemail: true,
  smsRecap: true,
};

export const integrations: Integration[] = [
  { id: "agenda", name: "Agenda partagé", category: "Agenda", description: "Créer et déplacer les rendez-vous dans le planning de l'équipe.", connected: true },
  { id: "planning", name: "Planning praticiens", category: "Agenda", description: "Synchroniser les disponibilités de chaque praticien en temps réel.", connected: false },
  { id: "crm", name: "CRM clients", category: "CRM", description: "Créer une fiche contact et journaliser chaque appel entrant.", connected: true },
  { id: "pipeline", name: "Pipeline commercial", category: "CRM", description: "Pousser les demandes de devis dans la colonne « À qualifier ».", connected: false },
  { id: "sms", name: "SMS de confirmation", category: "Messagerie", description: "Envoyer un récapitulatif au client juste après l'appel.", connected: true },
  { id: "email", name: "Rapport e-mail quotidien", category: "Messagerie", description: "Recevoir chaque matin le résumé des appels de la veille.", connected: true },
  { id: "webhook", name: "Webhooks", category: "Développeur", description: "Envoyer chaque appel terminé vers votre propre service.", connected: false },
  { id: "api", name: "Clé API", category: "Développeur", description: "Lire les appels et transcriptions depuis vos outils internes.", connected: true },
];

export const activity: ActivityPoint[] = [
  { day: "Lun", appels: 42, rdv: 14 },
  { day: "Mar", appels: 51, rdv: 19 },
  { day: "Mer", appels: 47, rdv: 16 },
  { day: "Jeu", appels: 63, rdv: 24 },
  { day: "Ven", appels: 58, rdv: 21 },
  { day: "Sam", appels: 26, rdv: 9 },
  { day: "Dim", appels: 11, rdv: 3 },
];

export const calls: CallRecord[] = [
  {
    id: "c-1042",
    date: "2026-09-16T09:12:00.000Z",
    caller: "+33 6 42 18 90 21",
    callerName: "Camille Roussel",
    durationSec: 96,
    status: "traite",
    outcome: "Rendez-vous pris",
    sentiment: "positif",
    summary: "Nouvelle patiente, premier rendez-vous fixé jeudi 14h30. Confirmation SMS envoyée.",
    tags: ["Rendez-vous", "Nouveau patient"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour ! Je suis Léa. Que puis-je faire pour vous ?" },
      { at: "00:05", speaker: "client", text: "Bonjour, je voudrais un premier rendez-vous." },
      { at: "00:11", speaker: "agent", text: "Avec plaisir. Jeudi 14h30 ou vendredi 9h15 sont libres." },
      { at: "00:22", speaker: "client", text: "Jeudi 14h30 me convient." },
      { at: "00:30", speaker: "agent", text: "Parfait. À quel nom ?" },
      { at: "00:36", speaker: "client", text: "Camille Roussel." },
      { at: "01:20", speaker: "agent", text: "C'est enregistré, vous recevez un SMS de confirmation. Bonne journée !" },
    ],
  },
  {
    id: "c-1041",
    date: "2026-09-16T08:47:00.000Z",
    caller: "+33 7 88 40 12 03",
    callerName: null,
    durationSec: 48,
    status: "traite",
    outcome: "Renseignement donné",
    sentiment: "neutre",
    summary: "Question sur les horaires du samedi et l'accès en tramway. Adresse envoyée par SMS.",
    tags: ["Horaires", "Accès"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour !" },
      { at: "00:04", speaker: "client", text: "Vous ouvrez le samedi ?" },
      { at: "00:08", speaker: "agent", text: "Oui, de 9h à 12h30 le samedi matin." },
      { at: "00:19", speaker: "client", text: "Et c'est accessible en tram ?" },
      { at: "00:24", speaker: "agent", text: "Ligne B, arrêt Victoire, puis deux minutes à pied." },
      { at: "00:41", speaker: "client", text: "Merci beaucoup." },
    ],
  },
  {
    id: "c-1040",
    date: "2026-09-15T17:58:00.000Z",
    caller: "+33 6 11 55 27 64",
    callerName: "Yanis Delmas",
    durationSec: 132,
    status: "transfere",
    outcome: "Transfert humain",
    sentiment: "negatif",
    summary: "Douleur aiguë signalée. Transfert vers la ligne d'urgence après 14 secondes.",
    tags: ["Urgence", "Transfert"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour, je suis Léa." },
      { at: "00:06", speaker: "client", text: "J'ai très mal depuis ce matin, c'est insupportable." },
      { at: "00:12", speaker: "agent", text: "Je comprends, je traite cela en urgence et je vous passe le praticien de garde." },
      { at: "00:14", speaker: "agent", text: "Transfert vers +33 5 56 12 34 56." },
    ],
  },
  {
    id: "c-1039",
    date: "2026-09-15T14:22:00.000Z",
    caller: "+33 5 56 44 12 88",
    callerName: "Pharmacie Victoire",
    durationSec: 74,
    status: "traite",
    outcome: "Message laissé",
    sentiment: "neutre",
    summary: "Demande de rappel concernant une ordonnance. Message transmis à l'assistante.",
    tags: ["Rappel", "Partenaire"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour !" },
      { at: "00:05", speaker: "client", text: "Ici la pharmacie Victoire, c'est au sujet d'une ordonnance." },
      { at: "00:14", speaker: "agent", text: "Je note votre demande et je fais rappeler avant 17h." },
      { at: "01:02", speaker: "client", text: "Très bien, merci." },
    ],
  },
  {
    id: "c-1038",
    date: "2026-09-15T11:05:00.000Z",
    caller: "+33 6 73 29 41 10",
    callerName: null,
    durationSec: 0,
    status: "manque",
    outcome: "Message laissé",
    sentiment: "neutre",
    summary: "Appel raccroché avant la réponse de l'agent. Rappel automatique proposé par SMS.",
    tags: ["Raccroché"],
    transcript: [{ at: "00:00", speaker: "agent", text: "Appel interrompu avant le décroché." }],
  },
  {
    id: "c-1037",
    date: "2026-09-14T16:41:00.000Z",
    caller: "+33 6 90 03 77 52",
    callerName: "Sofia Benali",
    durationSec: 158,
    status: "traite",
    outcome: "Devis demandé",
    sentiment: "positif",
    summary: "Demande de devis pour un traitement complet. Fiche créée dans le CRM.",
    tags: ["Devis", "CRM"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour !" },
      { at: "00:06", speaker: "client", text: "Je voudrais une estimation pour un traitement complet." },
      { at: "00:18", speaker: "agent", text: "Je note votre demande, un devis détaillé vous sera envoyé sous 48h." },
      { at: "02:30", speaker: "client", text: "Parfait, merci beaucoup." },
    ],
  },
  {
    id: "c-1036",
    date: "2026-09-14T09:30:00.000Z",
    caller: "+33 7 61 23 09 44",
    callerName: null,
    durationSec: 61,
    status: "rappel",
    outcome: "Rendez-vous pris",
    sentiment: "positif",
    summary: "Déplacement d'un rendez-vous du mardi au jeudi, agenda mis à jour.",
    tags: ["Rendez-vous", "Modification"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonjour !" },
      { at: "00:07", speaker: "client", text: "Je dois décaler mon rendez-vous de mardi." },
      { at: "00:21", speaker: "agent", text: "Jeudi 11h est disponible, je fais la modification." },
      { at: "00:52", speaker: "client", text: "Merci, c'est noté." },
    ],
  },
  {
    id: "c-1035",
    date: "2026-09-13T19:14:00.000Z",
    caller: "+33 6 34 78 21 06",
    callerName: null,
    durationSec: 39,
    status: "traite",
    outcome: "Renseignement donné",
    sentiment: "neutre",
    summary: "Appel hors horaires : tarifs de première consultation communiqués.",
    tags: ["Hors horaires", "Tarifs"],
    transcript: [
      { at: "00:00", speaker: "agent", text: "Cabinet Saint-Germain, bonsoir !" },
      { at: "00:05", speaker: "client", text: "Combien coûte une première consultation ?" },
      { at: "00:10", speaker: "agent", text: "60 €, partiellement remboursés par l'Assurance maladie." },
      { at: "00:33", speaker: "client", text: "Merci, bonne soirée." },
    ],
  },
];

export const statusLabels: Record<CallStatus, string> = {
  traite: "Traité par l'IA",
  transfere: "Transféré",
  manque: "Manqué",
  rappel: "Rappel programmé",
};

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatCallDate(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export const dashboardStats = {
  appelsTraites: 298,
  tauxReponse: 99,
  dureeMoyenneSec: 86,
  rendezVous: 106,
  minutesConsommees: 428,
  minutesIncluses: 1200,
};
