// Données de démonstration AlloClient — SAV téléphonique e-commerce.
// Aucune base de données n'est connectée : tout ce que l'application affiche
// provient de ce fichier typé.

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export const INSTALLATION_BASE_FEE = 99; // € — frais uniques avant remise selon le forfait

export type CallStatus = "resolu" | "transfere" | "ticket" | "rappel";

export type CallReason = "suivi" | "rdv" | "avarie" | "retour" | "reclamation" | "produit";

export type Carrier = "Colissimo" | "Chronopost" | "DPD" | "GLS" | "Livraison 2 personnes";

export type OrderStatus =
  "preparation" | "expediee" | "en_transit" | "rdv_planifie" | "livree" | "retard" | "litige";

export interface TranscriptLine {
  at: string;
  speaker: "agent" | "client";
  text: string;
}

export interface TrackingEvent {
  at: string;
  label: string;
  location: string;
}

export interface OrderItem {
  label: string;
  quantity: number;
  price: number;
}

export interface Order {
  id: string;
  reference: string;
  shop: "Shopify" | "WooCommerce";
  customer: string;
  phone: string;
  email: string;
  city: string;
  placedAt: string;
  total: number;
  items: OrderItem[];
  carrier: Carrier;
  tracking: string;
  status: OrderStatus;
  promisedDate: string;
  newDate: string | null;
  appointmentSlot: string | null;
  events: TrackingEvent[];
}

export interface SupportTicket {
  id: string;
  orderId: string;
  reason: CallReason;
  title: string;
  priority: "haute" | "moyenne" | "basse";
  state: "ouvert" | "en_cours" | "resolu";
  owner: string;
  openedAt: string;
  openedBy: "Agent IA" | "Équipe";
  note: string;
}

export interface CallRecord {
  id: string;
  date: string;
  caller: string;
  callerName: string | null;
  orderId: string | null;
  carrier: Carrier | null;
  reason: CallReason;
  durationSec: number;
  status: CallStatus;
  outcome: string;
  action: string;
  summary: string;
  tags: string[];
  sentiment: "positif" | "neutre" | "negatif";
  transcript: TranscriptLine[];
}

export type DemoStepKind = "identification" | "recherche" | "transporteur" | "action" | "resume";

export interface DemoStep {
  kind: DemoStepKind;
  label: string;
  detail: string;
}

export interface DemoScenario {
  id: string;
  label: string;
  description: string;
  orderId: string;
  callId: string;
  lines: { speaker: "agent" | "client"; text: string; delayMs: number }[];
  steps: DemoStep[];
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
  id: "essentiel" | "boutique" | "volume";
  name: string;
  setup: number; // Frais d’installation nets à payer une seule fois.
  setupBase: number; // Base commune avant remise.
  setupDiscountPercent: number;
  monthly: number;
  yearly: number;
  tagline: string;
  reception: string;
  outgoing: string;
  recharge: string;
  /** -1 indicates unlimited monthly outgoing mobile minutes; 0 means disabled. */
  outboundMinutes: number;
  /** Optional OVH SIP line billed separately by the carrier. */
  ovh: {
    offer: string;
    monthlyExVat: number;
    monthlyIncVat: number;
    fixedCalling: string;
    mobileCalling: string;
    link: string;
  };
  rechargeMinutes: number;
  rechargePrice: number;
  features: string[];
  highlighted: boolean;
  note?: string;
}

export interface Capability {
  id: string;
  title: string;
  description: string;
  icon: "search" | "truck" | "undo" | "ticket" | "calendar" | "headset" | "message";
}

export interface Sector {
  id: string;
  name: string;
  typicalCall: string;
  detail: string;
}

export interface Advantage {
  id: string;
  title: string;
  description: string;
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

export type IntegrationCategory =
  "Boutique" | "Transporteurs" | "Messagerie" | "Helpdesk" | "Développeur";

export interface Integration {
  id: string;
  name: string;
  category: IntegrationCategory;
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

export interface EscalationRule {
  id: string;
  label: string;
  number: string;
  condition: string;
}

export type IntentKind = "rendez_vous" | "suivi" | "horaires" | "urgence" | "personnalise";

export interface AgentIntent {
  id: string;
  kind: IntentKind;
  name: string;
  enabled: boolean;
  /** Mots-clés de déclenchement (bascule) */
  keywords: string[];
  /** Réponse prononcée par l'agent */
  reply: string;
  /** Action déclenchée après la réponse */
  action: string;
  /** Numéro cible pour les intentions de transfert */
  transferNumber?: string | undefined;
}

export type AgentTone = "Chaleureux" | "Professionnel" | "Direct" | "Rassurant";
export type AgentPoliteness = "Tutoiement" | "Vouvoiement" | "Vouvoiement formel";
export type AfterHoursMode = "repondeur" | "message" | "transfert";

export interface AgentConfig {
  agentName: string;
  companyName: string;
  /** Favicon of the customer's website discovered during onboarding. */
  brandFaviconUrl?: string;
  template: string;
  greeting: string;
  returnPolicy: string;
  hours: BusinessHour[];
  knowledge: FaqEntry[];
  transfers: EscalationRule[];
  intents: AgentIntent[];
  tone: AgentTone;
  politeness: AgentPoliteness;
  afterHoursMode: AfterHoursMode;
  afterHoursMessage: string;
  afterHoursNumber: string;
  afterHoursMusicEnabled: boolean;
  afterHoursMusicLibraryId: string;
  afterHoursMusicVolume: number;
  voiceId: string;
  speed: number;
  language: string;
  recapSms: boolean;
  recapEmail: boolean;
  recapWhatsapp: boolean;
  autoTicket: boolean;
}

export interface VoiceOption {
  id: string;
  label: string;
  description: string;
}

export interface ActivityPoint {
  day: string;
  appels: number;
  resolus: number;
}

/* ------------------------------------------------------------------ */
/* Libellés                                                            */
/* ------------------------------------------------------------------ */

export const statusLabels: Record<CallStatus, string> = {
  resolu: "Résolu par l'IA",
  transfere: "Transféré",
  ticket: "Ticket SAV ouvert",
  rappel: "Rappel programmé",
};

export const reasonLabels: Record<CallReason, string> = {
  suivi: "Suivi de commande",
  rdv: "Rendez-vous de livraison",
  avarie: "Produit endommagé",
  retour: "Retour et remboursement",
  reclamation: "Réclamation",
  produit: "Question produit",
};

export const orderStatusLabels: Record<OrderStatus, string> = {
  preparation: "En préparation",
  expediee: "Expédiée",
  en_transit: "En transit",
  rdv_planifie: "Rendez-vous planifié",
  livree: "Livrée",
  retard: "En retard",
  litige: "Litige en cours",
};

export const carriers: Carrier[] = [
  "Colissimo",
  "Chronopost",
  "DPD",
  "GLS",
  "Livraison 2 personnes",
];

/* ------------------------------------------------------------------ */
/* Commandes                                                           */
/* ------------------------------------------------------------------ */

export const orders: Order[] = [
  {
    id: "o-4812",
    reference: "#4812",
    shop: "Shopify",
    customer: "Camille Roussel",
    phone: "+33 6 42 18 90 21",
    email: "camille.roussel@exemple.fr",
    city: "Bordeaux",
    placedAt: "2026-09-02T10:14:00.000Z",
    total: 1349,
    items: [
      { label: "Canapé d'angle Lisbonne, tissu sable", quantity: 1, price: 1199 },
      { label: "Pouf assorti", quantity: 1, price: 150 },
    ],
    carrier: "Livraison 2 personnes",
    tracking: "L2P-778124",
    status: "retard",
    promisedDate: "2026-09-15",
    newDate: "2026-09-19",
    appointmentSlot: "19 septembre, 9h–12h",
    events: [
      { at: "2026-09-03T08:20:00.000Z", label: "Commande préparée", location: "Entrepôt Mérignac" },
      {
        at: "2026-09-10T07:05:00.000Z",
        label: "Prise en charge transporteur",
        location: "Mérignac",
      },
      {
        at: "2026-09-14T16:40:00.000Z",
        label: "Retard signalé — tournée saturée",
        location: "Bordeaux Nord",
      },
      {
        at: "2026-09-16T08:10:00.000Z",
        label: "Nouveau créneau proposé",
        location: "Bordeaux Nord",
      },
    ],
  },
  {
    id: "o-4790",
    reference: "#4790",
    shop: "WooCommerce",
    customer: "Yanis Delmas",
    phone: "+33 6 73 29 41 10",
    email: "y.delmas@exemple.fr",
    city: "Toulouse",
    placedAt: "2026-08-28T15:32:00.000Z",
    total: 749,
    items: [{ label: "Lave-linge séchant 9 kg", quantity: 1, price: 749 }],
    carrier: "Livraison 2 personnes",
    tracking: "L2P-771902",
    status: "litige",
    promisedDate: "2026-09-12",
    newDate: null,
    appointmentSlot: null,
    events: [
      { at: "2026-09-09T06:50:00.000Z", label: "Expédiée", location: "Entrepôt Toulouse Sud" },
      { at: "2026-09-12T11:20:00.000Z", label: "Livrée au domicile", location: "Toulouse" },
      {
        at: "2026-09-15T17:58:00.000Z",
        label: "Avarie déclarée par le client",
        location: "Toulouse",
      },
    ],
  },
  {
    id: "o-4835",
    reference: "#4835",
    shop: "Shopify",
    customer: "Sofia Brunet",
    phone: "+33 7 88 40 12 03",
    email: "sofia.brunet@exemple.fr",
    city: "Nantes",
    placedAt: "2026-09-08T09:02:00.000Z",
    total: 989,
    items: [
      { label: "Matelas ressorts ensachés 160×200", quantity: 1, price: 799 },
      { label: "Sommier tapissier", quantity: 1, price: 190 },
    ],
    carrier: "Livraison 2 personnes",
    tracking: "L2P-780455",
    status: "rdv_planifie",
    promisedDate: "2026-09-18",
    newDate: "2026-09-22",
    appointmentSlot: "22 septembre, 14h–17h",
    events: [
      {
        at: "2026-09-10T09:30:00.000Z",
        label: "Préparation terminée",
        location: "Entrepôt Carquefou",
      },
      { at: "2026-09-15T07:15:00.000Z", label: "Rendez-vous initial fixé", location: "Nantes" },
      {
        at: "2026-09-16T10:05:00.000Z",
        label: "Rendez-vous déplacé par le client",
        location: "Nantes",
      },
    ],
  },
  {
    id: "o-4761",
    reference: "#4761",
    shop: "WooCommerce",
    customer: "Pharmacie Victoire",
    phone: "+33 5 56 44 20 88",
    email: "contact@pharmacie-victoire.fr",
    city: "Bordeaux",
    placedAt: "2026-08-21T13:45:00.000Z",
    total: 428,
    items: [{ label: "Fauteuil de bureau ergonomique", quantity: 2, price: 214 }],
    carrier: "DPD",
    tracking: "DPD-5540118",
    status: "livree",
    promisedDate: "2026-08-27",
    newDate: null,
    appointmentSlot: null,
    events: [
      { at: "2026-08-23T08:00:00.000Z", label: "Expédiée", location: "Entrepôt Bruges" },
      { at: "2026-08-27T14:12:00.000Z", label: "Livrée", location: "Bordeaux" },
    ],
  },
  {
    id: "o-4848",
    reference: "#4848",
    shop: "Shopify",
    customer: "Marc Villard",
    phone: "+33 6 11 55 87 32",
    email: "marc.villard@exemple.fr",
    city: "Lyon",
    placedAt: "2026-09-12T18:20:00.000Z",
    total: 312,
    items: [
      { label: "Kit de freins avant, référence BR-4420", quantity: 1, price: 249 },
      { label: "Liquide de frein DOT 4", quantity: 2, price: 31.5 },
    ],
    carrier: "Chronopost",
    tracking: "CHR-9911204",
    status: "en_transit",
    promisedDate: "2026-09-17",
    newDate: null,
    appointmentSlot: null,
    events: [
      { at: "2026-09-13T06:40:00.000Z", label: "Colis pris en charge", location: "Lyon Corbas" },
      {
        at: "2026-09-16T05:55:00.000Z",
        label: "En cours d'acheminement",
        location: "Agence Lyon Est",
      },
    ],
  },
  {
    id: "o-4802",
    reference: "#4802",
    shop: "WooCommerce",
    customer: "Inès Lemoine",
    phone: "+33 6 90 03 77 45",
    email: "ines.lemoine@exemple.fr",
    city: "Rennes",
    placedAt: "2026-09-01T11:11:00.000Z",
    total: 1580,
    items: [{ label: "Réfrigérateur américain inox", quantity: 1, price: 1580 }],
    carrier: "Livraison 2 personnes",
    tracking: "L2P-774318",
    status: "livree",
    promisedDate: "2026-09-11",
    newDate: null,
    appointmentSlot: null,
    events: [
      { at: "2026-09-05T08:25:00.000Z", label: "Expédiée", location: "Entrepôt Rennes" },
      { at: "2026-09-11T10:40:00.000Z", label: "Livrée et installée", location: "Rennes" },
    ],
  },
  {
    id: "o-4856",
    reference: "#4856",
    shop: "Shopify",
    customer: "Théo Marchand",
    phone: "+33 7 61 24 09 58",
    email: "theo.marchand@exemple.fr",
    city: "Lille",
    placedAt: "2026-09-14T16:05:00.000Z",
    total: 219,
    items: [{ label: "Table de chevet chêne massif", quantity: 2, price: 109.5 }],
    carrier: "GLS",
    tracking: "GLS-3320877",
    status: "expediee",
    promisedDate: "2026-09-19",
    newDate: null,
    appointmentSlot: null,
    events: [
      { at: "2026-09-15T09:10:00.000Z", label: "Colis remis au transporteur", location: "Roubaix" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Tickets SAV                                                         */
/* ------------------------------------------------------------------ */

export const tickets: SupportTicket[] = [
  {
    id: "SAV-3092",
    orderId: "o-4790",
    reason: "avarie",
    title: "Lave-linge livré avec un hublot fissuré",
    priority: "haute",
    state: "en_cours",
    owner: "Nadia (SAV)",
    openedAt: "2026-09-15T17:58:00.000Z",
    openedBy: "Agent IA",
    note: "Photos demandées par SMS, reçues. Échange standard proposé sous 5 jours.",
  },
  {
    id: "SAV-3088",
    orderId: "o-4812",
    reason: "suivi",
    title: "Retard de livraison canapé — geste commercial demandé",
    priority: "moyenne",
    state: "ouvert",
    owner: "Nadia (SAV)",
    openedAt: "2026-09-16T09:12:00.000Z",
    openedBy: "Agent IA",
    note: "Nouveau créneau accepté. Le client demande un avoir sur les frais de livraison.",
  },
  {
    id: "SAV-3081",
    orderId: "o-4802",
    reason: "reclamation",
    title: "Demande de remboursement partiel — rayure sur la porte",
    priority: "haute",
    state: "en_cours",
    owner: "Julien (Responsable)",
    openedAt: "2026-09-14T11:26:00.000Z",
    openedBy: "Agent IA",
    note: "Transféré à un humain pendant l'appel. Expertise photo en attente.",
  },
  {
    id: "SAV-3075",
    orderId: "o-4761",
    reason: "retour",
    title: "Retour d'un fauteuil sur deux",
    priority: "basse",
    state: "resolu",
    owner: "Nadia (SAV)",
    openedAt: "2026-09-08T15:02:00.000Z",
    openedBy: "Agent IA",
    note: "Étiquette de retour envoyée par e-mail, colis réceptionné, remboursement effectué.",
  },
  {
    id: "SAV-3068",
    orderId: "o-4835",
    reason: "rdv",
    title: "Créneau de livraison à confirmer avec le transporteur",
    priority: "basse",
    state: "resolu",
    owner: "Agent IA",
    openedAt: "2026-09-16T10:05:00.000Z",
    openedBy: "Agent IA",
    note: "Créneau du 22 septembre 14h–17h confirmé, SMS envoyé au client.",
  },
];

/* ------------------------------------------------------------------ */
/* Scénarios de démonstration                                          */
/* ------------------------------------------------------------------ */

export const scenarios: DemoScenario[] = [
  {
    id: "retard",
    label: "« Où est mon canapé ? »",
    description: "Retard transporteur, nouvelle date proposée et SMS de confirmation.",
    orderId: "o-4812",
    callId: "c-1042",
    lines: [
      {
        speaker: "agent",
        text: "Meubles Atelier, bonjour ! Vous appelez au sujet d'une commande ?",
        delayMs: 0,
      },
      {
        speaker: "client",
        text: "Oui, mon canapé devait arriver lundi et je n'ai aucune nouvelle.",
        delayMs: 2600,
      },
      {
        speaker: "agent",
        text: "Je regarde tout de suite. Je vous retrouve avec votre numéro : commande 4812 au nom de Camille Roussel, c'est bien cela ?",
        delayMs: 5200,
      },
      { speaker: "client", text: "C'est ça.", delayMs: 8200 },
      {
        speaker: "agent",
        text: "Votre canapé d'angle Lisbonne est parti de Mérignac le 10. Le transporteur a signalé une tournée saturée lundi, la livraison a été reprogrammée.",
        delayMs: 10200,
      },
      { speaker: "client", text: "Reprogrammée à quand ?", delayMs: 14200 },
      {
        speaker: "agent",
        text: "Samedi 19 septembre entre 9h et midi. Je vous réserve ce créneau ?",
        delayMs: 16200,
      },
      { speaker: "client", text: "Oui, parfait.", delayMs: 19600 },
      {
        speaker: "agent",
        text: "C'est noté. Vous recevez le SMS de confirmation dans quelques secondes, et j'ouvre une demande pour votre geste commercial sur les frais de livraison.",
        delayMs: 21400,
      },
    ],
    steps: [
      {
        kind: "identification",
        label: "Client identifié",
        detail: "Numéro reconnu : Camille Roussel, Bordeaux.",
      },
      {
        kind: "recherche",
        label: "Commande retrouvée",
        detail: "Shopify #4812 · canapé d'angle Lisbonne · 1 349 €.",
      },
      {
        kind: "transporteur",
        label: "Transporteur interrogé",
        detail:
          "Livraison 2 personnes L2P-778124 · retard confirmé · nouveau créneau 19/09 9h–12h.",
      },
      {
        kind: "action",
        label: "Actions déclenchées",
        detail: "Créneau réservé, SMS envoyé, ticket SAV-3088 ouvert.",
      },
      {
        kind: "resume",
        label: "Résumé enregistré",
        detail: "Appel classé « Suivi de commande », résolu sans intervention humaine.",
      },
    ],
    result:
      "Créneau du 19 septembre réservé, SMS envoyé et ticket SAV-3088 ouvert pour le geste commercial.",
  },
  {
    id: "avarie",
    label: "« Mon lave-linge est arrivé abîmé »",
    description: "Ouverture immédiate d'un dossier SAV avec numéro de ticket.",
    orderId: "o-4790",
    callId: "c-1039",
    lines: [
      {
        speaker: "agent",
        text: "Meubles Atelier, bonjour ! Que puis-je faire pour vous ?",
        delayMs: 0,
      },
      {
        speaker: "client",
        text: "J'ai reçu mon lave-linge vendredi et le hublot est fissuré.",
        delayMs: 2500,
      },
      {
        speaker: "agent",
        text: "Je suis désolée. Je retrouve votre commande 4790, livrée le 12 septembre à Toulouse. Je peux ouvrir un dossier tout de suite.",
        delayMs: 5400,
      },
      { speaker: "client", text: "Oui, il me faut une solution rapide.", delayMs: 9400 },
      {
        speaker: "agent",
        text: "L'appareil est sous garantie et l'avarie est déclarée dans les délais. Je vous propose un échange standard.",
        delayMs: 11400,
      },
      { speaker: "client", text: "D'accord pour l'échange.", delayMs: 15000 },
      {
        speaker: "agent",
        text: "Dossier SAV-3092 créé, priorité haute. Je vous envoie par SMS le lien pour déposer deux photos du hublot. Nadia vous rappelle sous 24 heures.",
        delayMs: 17000,
      },
    ],
    steps: [
      {
        kind: "identification",
        label: "Client identifié",
        detail: "Numéro reconnu : Yanis Delmas, Toulouse.",
      },
      {
        kind: "recherche",
        label: "Commande retrouvée",
        detail: "WooCommerce #4790 · lave-linge séchant 9 kg · livré le 12/09.",
      },
      {
        kind: "transporteur",
        label: "Livraison vérifiée",
        detail: "Livraison 2 personnes L2P-771902 · livrée · avarie déclarée dans les délais.",
      },
      {
        kind: "action",
        label: "Actions déclenchées",
        detail: "Ticket SAV-3092 (priorité haute), lien photos envoyé par SMS, rappel sous 24 h.",
      },
      {
        kind: "resume",
        label: "Résumé enregistré",
        detail: "Appel classé « Produit endommagé », dossier assigné à Nadia.",
      },
    ],
    result:
      "Dossier SAV-3092 ouvert en priorité haute avec demande de photos et rappel sous 24 heures.",
  },
  {
    id: "rdv",
    label: "« Je veux décaler ma livraison »",
    description: "Créneau de livraison modifié et confirmé pendant l'appel.",
    orderId: "o-4835",
    callId: "c-1044",
    lines: [
      { speaker: "agent", text: "Meubles Atelier, bonjour !", delayMs: 0 },
      {
        speaker: "client",
        text: "Bonjour, je dois déplacer la livraison de mon matelas, je ne serai pas là vendredi.",
        delayMs: 2300,
      },
      {
        speaker: "agent",
        text: "Bien sûr. Commande 4835, matelas et sommier, actuellement prévue le 18 septembre. Je regarde les créneaux disponibles.",
        delayMs: 5200,
      },
      {
        speaker: "client",
        text: "Plutôt en début de semaine suivante si possible.",
        delayMs: 9400,
      },
      {
        speaker: "agent",
        text: "Le transporteur propose lundi 21 après-midi ou mardi 22 de 14h à 17h.",
        delayMs: 11600,
      },
      { speaker: "client", text: "Mardi 22, c'est parfait.", delayMs: 15200 },
      {
        speaker: "agent",
        text: "Créneau du 22 septembre de 14h à 17h confirmé. Vous recevez le SMS récapitulatif, et le transporteur vous préviendra la veille.",
        delayMs: 17200,
      },
    ],
    steps: [
      {
        kind: "identification",
        label: "Client identifié",
        detail: "Numéro reconnu : Sofia Brunet, Nantes.",
      },
      {
        kind: "recherche",
        label: "Commande retrouvée",
        detail: "Shopify #4835 · matelas 160×200 et sommier · 989 €.",
      },
      {
        kind: "transporteur",
        label: "Créneaux interrogés",
        detail: "Livraison 2 personnes L2P-780455 · deux créneaux disponibles proposés.",
      },
      {
        kind: "action",
        label: "Actions déclenchées",
        detail: "Rendez-vous déplacé au 22/09 14h–17h, SMS envoyé, ticket SAV-3068 clôturé.",
      },
      {
        kind: "resume",
        label: "Résumé enregistré",
        detail: "Appel classé « Rendez-vous de livraison », résolu sans intervention humaine.",
      },
    ],
    result: "Livraison replanifiée au 22 septembre de 14h à 17h, confirmation envoyée par SMS.",
  },
  {
    id: "remboursement",
    label: "« Je veux être remboursé »",
    description: "Réclamation sensible transférée à un conseiller humain.",
    orderId: "o-4802",
    callId: "c-1036",
    lines: [
      { speaker: "agent", text: "Meubles Atelier, bonjour !", delayMs: 0 },
      {
        speaker: "client",
        text: "Mon réfrigérateur est rayé sur la porte, je veux être remboursé, pas un échange.",
        delayMs: 2400,
      },
      {
        speaker: "agent",
        text: "Je comprends. Commande 4802, réfrigérateur américain livré le 11 septembre à Rennes.",
        delayMs: 5800,
      },
      {
        speaker: "client",
        text: "Exactement, et je ne veux pas attendre trois semaines.",
        delayMs: 9600,
      },
      {
        speaker: "agent",
        text: "Une demande de remboursement sur un appareil livré demande l'accord d'un conseiller. Je vous passe Julien, du service réclamations, immédiatement.",
        delayMs: 11800,
      },
      { speaker: "client", text: "Très bien.", delayMs: 16200 },
      {
        speaker: "agent",
        text: "Je lui transmets votre commande, l'historique de livraison et votre demande. Ne quittez pas.",
        delayMs: 17800,
      },
    ],
    steps: [
      {
        kind: "identification",
        label: "Client identifié",
        detail: "Numéro reconnu : Inès Lemoine, Rennes.",
      },
      {
        kind: "recherche",
        label: "Commande retrouvée",
        detail: "WooCommerce #4802 · réfrigérateur américain · 1 580 €.",
      },
      {
        kind: "transporteur",
        label: "Livraison vérifiée",
        detail: "Livraison 2 personnes L2P-774318 · livrée et installée le 11/09.",
      },
      {
        kind: "action",
        label: "Transfert humain",
        detail: "Règle « demande de remboursement » : transfert à Julien avec le contexte complet.",
      },
      {
        kind: "resume",
        label: "Résumé enregistré",
        detail: "Appel classé « Réclamation », ticket SAV-3081 suivi par un conseiller.",
      },
    ],
    result:
      "Réclamation transférée à un conseiller avec l'historique complet, ticket SAV-3081 en cours.",
  },
];

/* ------------------------------------------------------------------ */
/* Voix                                                                */
/* ------------------------------------------------------------------ */

export const audioSamples: AudioSample[] = [
  {
    id: "s1",
    voice: "Agent vocal",
    language: "Français",
    tone: "Chaleureuse",
    durationSec: 14,
    transcript:
      "Votre commande 4812 est bien partie de notre entrepôt. Le transporteur propose une nouvelle livraison samedi matin, je vous réserve ce créneau ?",
    waveform: [12, 28, 42, 60, 48, 70, 55, 38, 64, 80, 52, 34, 46, 66, 30, 18, 40, 58, 44, 22],
  },
  {
    id: "s2",
    voice: "Marc",
    language: "Français",
    tone: "Rassurante",
    durationSec: 12,
    transcript:
      "Je vois que votre appareil a été livré vendredi. J'ouvre tout de suite un dossier pour l'avarie et je vous envoie le lien pour les photos.",
    waveform: [20, 36, 52, 44, 68, 74, 50, 30, 42, 58, 66, 38, 24, 48, 62, 34, 28, 54, 46, 20],
  },
  {
    id: "s3",
    voice: "Iris",
    language: "Français",
    tone: "Dynamique",
    durationSec: 11,
    transcript:
      "Deux créneaux sont disponibles : lundi après-midi ou mardi de 14h à 17h. Lequel vous arrange le mieux ?",
    waveform: [26, 48, 66, 78, 54, 40, 62, 72, 46, 32, 58, 70, 44, 26, 50, 64, 38, 30, 56, 42],
  },
  {
    id: "s4",
    voice: "Noah",
    language: "Français et anglais",
    tone: "Neutre",
    durationSec: 13,
    transcript:
      "Your order has been shipped and is now in transit. I can send you the tracking link by text message right away.",
    waveform: [16, 30, 46, 58, 40, 64, 76, 50, 34, 52, 68, 44, 28, 42, 60, 36, 22, 48, 54, 26],
  },
];

export const voices: VoiceOption[] = [
  {
    id: "lea",
    label: "Agathe — français",
    description: "Voix féminine française Deepgram Aura-2.",
  },
  {
    id: "marc",
    label: "Hector — français",
    description: "Voix masculine française Deepgram Aura-2.",
  },
];

/* ------------------------------------------------------------------ */
/* Contenus marketing                                                  */
/* ------------------------------------------------------------------ */

export const capabilities: Capability[] = [
  {
    id: "cap-1",
    title: "Retrouve la commande pendant l'appel",
    description:
      "Recherche par référence et vérification par e-mail avant de communiquer le statut enregistré.",
    icon: "search",
  },
  {
    id: "cap-2",
    title: "Répond depuis vos pages",
    description:
      "Horaires, coordonnées et politiques issus des pages synchronisées de votre boutique.",
    icon: "truck",
  },
  {
    id: "cap-3",
    title: "Présente les produits",
    description:
      "Nom, description et prix issus du catalogue synchronisé ; un stock non vérifiable reste indiqué comme inconnu.",
    icon: "undo",
  },
  {
    id: "cap-4",
    title: "Conserve l'historique",
    description:
      "Transcription, durée, résumé et événements de l'appel apparaissent dans l'espace client.",
    icon: "ticket",
  },
  {
    id: "cap-5",
    title: "Recueille une demande de rappel",
    description:
      "Nom, téléphone et motif sont transmis à l'équipe quand une réponse humaine est nécessaire.",
    icon: "calendar",
  },
  {
    id: "cap-6",
    title: "Transfère les cas sensibles",
    description:
      "Le transfert utilise le numéro humain configuré ; les décisions sensibles restent prises par votre équipe.",
    icon: "headset",
  },
  {
    id: "cap-7",
    title: "Respecte vos autorisations",
    description:
      "Les accès commandes, produits, pages et écriture se règlent séparément et peuvent être retirés.",
    icon: "message",
  },
];

export const sectors: Sector[] = [
  {
    id: "meubles",
    name: "Meubles et produits encombrants",
    typicalCall: "« Où est mon canapé ? »",
    detail:
      "Livraison à deux personnes, créneaux longs, appels concentrés autour de la date promise.",
  },
  {
    id: "electromenager",
    name: "Électroménager",
    typicalCall: "« Mon appareil est arrivé abîmé »",
    detail:
      "Avaries, mises en service, reprise de l'ancien appareil : des dossiers qui se traitent au téléphone.",
  },
  {
    id: "literie",
    name: "Literie",
    typicalCall: "« Quand serai-je livré ? »",
    detail: "Matelas et sommiers volumineux, beaucoup de reprogrammations de créneaux.",
  },
  {
    id: "auto",
    name: "Pièces automobiles",
    typicalCall: "« Est-ce la bonne référence ? »",
    detail: "Urgence de l'immobilisation du véhicule, questions de compatibilité et de délai.",
  },
  {
    id: "rdv",
    name: "Commandes avec rendez-vous",
    typicalCall: "« Je veux décaler ma livraison »",
    detail:
      "Toute boutique dont la livraison se planifie : cuisines, agencement, installation à domicile.",
  },
];

export const advantages: Advantage[] = [
  {
    id: "a1",
    title: "Installation en moins de 15 minutes",
    description:
      "Boutique connectée, numéro branché, modèle d'agent choisi : vous êtes en ligne le jour même.",
  },
  {
    id: "a2",
    title: "Modèles d'agents par métier",
    description:
      "Meubles, électroménager, literie, pièces auto : le script, les questions et les règles sont déjà écrits.",
  },
  {
    id: "a3",
    title: "Connecteurs boutique",
    description:
      "Shopify, WooCommerce et PrestaShop ; la synchronisation automatique par lots est disponible pour Shopify.",
  },
  {
    id: "a4",
    title: "Un vrai tableau de bord métier",
    description: "État de la passerelle, appels, transcriptions, résumés et commandes consultées.",
  },
  {
    id: "a5",
    title: "Tarification transparente",
    description:
      "Frais d'installation affichés, abonnement clair, minutes incluses et montée de forfait transparente.",
  },
  {
    id: "a6",
    title: "Transfert humain fiable",
    description:
      "Règles d'escalade explicites : le conseiller reçoit l'appel avec la commande et le résumé.",
  },
  {
    id: "a7",
    title: "Accompagnement francophone",
    description:
      "Paramétrage, relecture des scripts et suivi des premières semaines par une équipe en France.",
  },
  {
    id: "a8",
    title: "Accès limités",
    description: "Secrets côté serveur, isolation par entreprise et accès boutique révocables.",
  },
];

export const steps = [
  {
    id: 1,
    title: "Entrez l'adresse de votre boutique",
    description:
      "AlloClient lit uniquement les pages publiques du site pour préparer le nom, l'accueil et les premières réponses de votre agent.",
  },
  {
    id: 2,
    title: "Validez votre conseillère",
    description:
      "Relisez le message d'accueil et les sujets détectés. Vous pourrez ensuite modifier la voix, les règles et la base de connaissances.",
  },
  {
    id: 3,
    title: "Choisissez votre numéro et activez",
    description:
      "Sélectionnez la zone du numéro et le forfait. Les connexions Shopify, WooCommerce ou PrestaShop se règlent ensuite dans votre espace.",
  },
] as const;

export const plans: PricingPlan[] = [
  {
    id: "essentiel",
    name: "Essentiel",
    setup: 79.2,
    setupBase: INSTALLATION_BASE_FEE,
    setupDiscountPercent: 20,
    monthly: 19.99,
    yearly: 199.9,
    tagline: "Pour les indépendants et petites entreprises qui veulent un standard toujours disponible.",
    reception: "Réception IA illimitée",
    outgoing: "Aucun appel sortant depuis AlloClient",
    recharge: "Appels entrants uniquement. Passez au forfait Pro pour appeler vos clients.",
    outboundMinutes: 0,
    ovh: {
      offer: "Découverte",
      monthlyExVat: 0.99,
      monthlyIncVat: 1.19,
      fixedCalling: "Fixes en France : illimités côté OVH (non utilisables en émission AlloClient sur Essentiel)",
      mobileCalling: "Mobiles et autres destinations : facturation à la minute par OVH",
      link: "https://www.ovhcloud.com/fr/phone/voip/decouverte/",
    },
    rechargeMinutes: 0,
    rechargePrice: 0,
    features: [
      "Réception des appels 24 h/24 selon vos horaires",
      "Ligne OVH Découverte disponible en option (fixes France)",
      "1 appel simultané",
      "Transfert humain et demandes de rappel",
      "Historique, transcriptions et résumés",
    ],
    highlighted: false,
    note: "Pour démarrer",
  },
  {
    id: "boutique",
    name: "Pro",
    setup: 49.5,
    setupBase: INSTALLATION_BASE_FEE,
    setupDiscountPercent: 50,
    monthly: 39.99,
    yearly: 399.9,
    tagline: "Pour les entreprises qui reçoivent des appels chaque semaine et rappellent leurs clients.",
    reception: "Réception IA illimitée",
    outgoing: "30 min d'appels sortants vers mobiles français incluses",
    recharge: "Puis +30 min : 8,99 € (recharge optionnelle).",
    outboundMinutes: 30,
    ovh: {
      offer: "Entreprise",
      monthlyExVat: 4.99,
      monthlyIncVat: 5.99,
      fixedCalling: "Fixes France, Belgique et 29 pays : illimités côté OVH",
      mobileCalling: "Mobiles : facturation à la minute par OVH ; 30 min IA incluses",
      link: "https://www.ovhcloud.com/fr/phone/voip/entreprise/",
    },
    rechargeMinutes: 30,
    rechargePrice: 8.99,
    features: [
      "Tout l'Essentiel",
      "2 appels simultanés",
      "Prise de rendez-vous et confirmations",
      "Intégrations et automatisations avancées",
      "Transfert avec contexte et règles d'escalade",
      "Suivi de qualité et diagnostics d'appel",
    ],
    highlighted: true,
    note: "Le plus choisi",
  },
  {
    id: "volume",
    name: "Volume",
    setup: 0,
    setupBase: INSTALLATION_BASE_FEE,
    setupDiscountPercent: 100,
    monthly: 69.99,
    yearly: 699.9,
    tagline: "Pour les équipes avec un volume régulier, plusieurs numéros ou de la prospection.",
    reception: "Réception IA illimitée",
    outgoing: "Appels sortants vers mobiles français illimités",
    recharge: "Pas de quota mensuel mobile AlloClient avec une ligne OVH Entreprise+ compatible.",
    outboundMinutes: -1,
    ovh: {
      offer: "Entreprise+",
      monthlyExVat: 14.99,
      monthlyIncVat: 17.99,
      fixedCalling: "Fixes France, Belgique et 29 pays : illimités côté OVH",
      mobileCalling: "Mobiles en France : illimités côté OVH (conditions opérateur)",
      link: "https://www.ovhcloud.com/fr/phone/voip/entreprise-mobile/",
    },
    rechargeMinutes: 0,
    rechargePrice: 0,
    features: [
      "Tout le forfait Pro",
      "Plusieurs équipes et plusieurs numéros",
      "Mobiles France illimités avec l'offre OVH Entreprise+ en option",
      "Centre d'appels et prospection",
      "Connexion helpdesk, webhooks et API",
      "Accompagnement dédié et revues mensuelles",
    ],
    highlighted: false,
    note: "Pour les équipes",
  },
];

export const testimonials: Testimonial[] = [
  {
    id: "t1",
    name: "Claire Mendes",
    role: "Responsable e-commerce, mobilier",
    quote:
      "Huit appels sur dix portaient sur la date de livraison. L'agent retrouve la commande, annonce le créneau et envoie le SMS. Mon équipe ne traite plus que les vrais litiges.",
    initials: "CM",
    metric: "78 % des appels résolus sans humain",
  },
  {
    id: "t2",
    name: "Bastien Royer",
    role: "Fondateur, boutique d'électroménager",
    quote:
      "Les avaries arrivent maintenant sous forme de dossiers déjà qualifiés, avec les photos demandées. On gagne une journée par semaine sur le traitement.",
    initials: "BR",
    metric: "1 jour par semaine récupéré",
  },
  {
    id: "t3",
    name: "Sonia Kessler",
    role: "Service client, literie en ligne",
    quote:
      "Les reprogrammations de créneaux se font pendant l'appel. Le transporteur est à jour et le client reçoit sa confirmation avant de raccrocher.",
    initials: "SK",
    metric: "0 rendez-vous perdu en trois mois",
  },
];

export const faq: FaqItem[] = [
  {
    id: "f1",
    question: "Comment l'agent retrouve-t-il une commande ?",
    answer:
      "Par le numéro de téléphone de l'appelant ou par la référence qu'il dicte. L'agent lit ensuite la fiche de commande de votre boutique : articles, montant, transporteur, numéro de suivi et date promise.",
  },
  {
    id: "f2",
    question: "Que se passe-t-il si le client est mécontent ?",
    answer:
      "Vous définissez les règles d'escalade : remboursement, avarie, ton agressif, montant élevé. Dans ces cas, l'agent transfère l'appel à la bonne personne en lui transmettant la commande et le résumé de l'échange.",
  },
  {
    id: "f3",
    question: "Faut-il changer de numéro de téléphone ?",
    answer:
      "Un nouveau numéro français est attribué à votre boutique lors de l’activation. Vous pouvez le communiquer directement ou rediriger votre numéro actuel vers AlloClient, en permanence, hors horaires ou en cas de débordement.",
  },
  {
    id: "f4",
    question: "L'agent peut-il modifier une commande ?",
    answer:
      "Il lit les commandes, ouvre des dossiers SAV et déplace les rendez-vous de livraison. Les modifications sensibles, comme un remboursement, restent validées par votre équipe.",
  },
  {
    id: "f5",
    question: "Où sont conservées les données ?",
    answer:
      "Les enregistrements, transcriptions et données de commande sont hébergés en Europe, avec une durée de conservation que vous choisissez.",
  },
  {
    id: "f6",
    question: "Combien de temps prend la mise en place ?",
    answer:
      "Moins de quinze minutes pour connecter la boutique, choisir le modèle métier et rediriger le numéro. L'accompagnement francophone vous aide à relire les scripts la première semaine.",
  },
];

/* ------------------------------------------------------------------ */
/* Espace client                                                       */
/* ------------------------------------------------------------------ */

export const defaultAgentConfig: AgentConfig = {
  agentName: "",
  companyName: "Meubles Atelier",
  template: "Meubles et produits encombrants",
  greeting: "Meubles Atelier, bonjour ! Vous appelez au sujet d'une commande ?",
  returnPolicy:
    "Retour accepté sous 30 jours si le produit est dans son emballage d'origine. Les frais de retour sont offerts pour les produits endommagés, sinon 39 € pour les articles volumineux.",
  hours: [
    { day: "Lundi", open: true, from: "08:30", to: "19:00" },
    { day: "Mardi", open: true, from: "08:30", to: "19:00" },
    { day: "Mercredi", open: true, from: "08:30", to: "19:00" },
    { day: "Jeudi", open: true, from: "08:30", to: "19:00" },
    { day: "Vendredi", open: true, from: "08:30", to: "18:00" },
    { day: "Samedi", open: true, from: "09:00", to: "13:00" },
    { day: "Dimanche", open: false, from: "09:00", to: "12:00" },
  ],
  knowledge: [
    {
      id: "k1",
      question: "Quels sont les délais de livraison pour un meuble volumineux ?",
      answer:
        "Entre 10 et 21 jours ouvrés selon la région, avec prise de rendez-vous par le transporteur.",
    },
    {
      id: "k2",
      question: "La livraison comprend-elle la montée à l'étage ?",
      answer:
        "Oui pour la livraison deux personnes, jusqu'au troisième étage sans ascenseur. Au-delà, un supplément de 25 € s'applique.",
    },
    {
      id: "k3",
      question: "Que faire si le colis est endommagé à la réception ?",
      answer:
        "Émettre des réserves sur le bon de livraison, photographier le produit, puis nous contacter sous 48 heures. Un dossier SAV est ouvert immédiatement.",
    },
    {
      id: "k4",
      question: "Reprenez-vous l'ancien appareil ou l'ancien meuble ?",
      answer:
        "Oui, la reprise est gratuite si elle est demandée au moment de la prise de rendez-vous de livraison.",
    },
  ],
  transfers: [
    {
      id: "t1",
      label: "Réclamations",
      number: "+33 5 56 12 34 56",
      condition: "Demande de remboursement ou client mécontent",
    },
    {
      id: "t2",
      label: "SAV avaries",
      number: "+33 5 56 12 34 78",
      condition: "Produit endommagé de plus de 800 €",
    },
    {
      id: "t3",
      label: "Grands comptes",
      number: "+33 6 12 34 56 78",
      condition: "Commande professionnelle supérieure à 3 000 €",
    },
  ],
  intents: [],
  tone: "Chaleureux",
  politeness: "Vouvoiement",
  afterHoursMode: "repondeur",
  afterHoursMessage:
    "Nos conseillers ne sont pas disponibles pour le moment. Je peux répondre à vos questions sur votre commande ou prendre un message pour un rappel dès l'ouverture.",
  afterHoursNumber: "+33 5 56 12 34 56",
  afterHoursMusicEnabled: false,
  afterHoursMusicLibraryId: "douceur",
  afterHoursMusicVolume: 0.18,
  voiceId: "lea",
  speed: 1,
  language: "Français",
  recapSms: true,
  recapEmail: true,
  recapWhatsapp: false,
  autoTicket: true,
};

/** Modèles d'intentions pré-remplis, activables en un clic. */
export const intentTemplates: AgentIntent[] = [
  {
    id: "int-rdv",
    kind: "rendez_vous",
    name: "Prise de rendez-vous de livraison",
    enabled: true,
    keywords: ["rendez-vous", "créneau", "livraison", "reprogrammer", "décaler", "date"],
    reply:
      "Je peux fixer ou déplacer votre rendez-vous de livraison. J'ai deux créneaux : mardi de 9h à 13h ou jeudi de 14h à 18h. Lequel vous convient ?",
    action: "Créneau réservé et confirmation envoyée par SMS",
  },
  {
    id: "int-suivi",
    kind: "suivi",
    name: "Suivi de commande et questions fréquentes",
    enabled: true,
    keywords: ["commande", "colis", "suivi", "où en est", "retard", "numéro de suivi", "retour"],
    reply:
      "Je retrouve votre commande avec votre numéro de téléphone ou la référence. Votre colis est chez le transporteur, la livraison est prévue sous 48 heures.",
    action: "Fiche commande lue et lien de suivi envoyé",
  },
  {
    id: "int-horaires",
    kind: "horaires",
    name: "Horaires et accès",
    enabled: true,
    keywords: ["horaires", "ouvert", "fermé", "adresse", "accès", "parking", "magasin"],
    reply:
      "Nous sommes ouverts du lundi au vendredi de 8h30 à 19h et le samedi de 9h à 13h. L'entrepôt se situe au 12 rue des Artisans, parking gratuit devant le bâtiment.",
    action: "Horaires et adresse envoyés par SMS",
  },
  {
    id: "int-urgence",
    kind: "urgence",
    name: "Transfert d'urgence",
    enabled: true,
    keywords: [
      "urgent",
      "responsable",
      "réclamation",
      "avocat",
      "remboursement immédiat",
      "litige",
    ],
    reply:
      "Je comprends l'urgence de votre situation. Je vous mets tout de suite en relation avec un conseiller.",
    action: "Transfert vers un conseiller humain",
    transferNumber: "+33 5 56 12 34 56",
  },
];

export const intentKindLabels: Record<IntentKind, string> = {
  rendez_vous: "Prise de rendez-vous",
  suivi: "Suivi et FAQ",
  horaires: "Horaires et accès",
  urgence: "Transfert d'urgence",
  personnalise: "Personnalisée",
};

export const agentTones: AgentTone[] = ["Chaleureux", "Professionnel", "Direct", "Rassurant"];
export const agentPoliteness: AgentPoliteness[] = [
  "Tutoiement",
  "Vouvoiement",
  "Vouvoiement formel",
];
export const afterHoursModes: { value: AfterHoursMode; label: string; description: string }[] = [
  {
    value: "repondeur",
    label: "Standard IA",
    description: "Le message d’absence est annoncé puis l’agent continue à répondre aux demandes autorisées.",
  },
  {
    value: "message",
    label: "Message vocal",
    description: "Le message d’absence est annoncé puis, si la messagerie vocale est activée, l’appelant peut laisser un message.",
  },
  {
    value: "transfert",
    label: "Transfert d’astreinte",
    description: "L’appel est envoyé vers le numéro d’astreinte configuré.",
  },
];

export const agentTemplates = [
  "Meubles et produits encombrants",
  "Électroménager",
  "Literie",
  "Pièces automobiles",
  "Commandes avec rendez-vous",
] as const;

export const integrations: Integration[] = [
  {
    id: "shopify",
    name: "Shopify",
    category: "Boutique",
    description: "Lecture des commandes, statuts, clients et numéros de suivi.",
    connected: true,
  },
  {
    id: "woo",
    name: "WooCommerce",
    category: "Boutique",
    description: "Connexion à une seconde boutique via la clé API REST.",
    connected: false,
  },
  {
    id: "colissimo",
    name: "Colissimo",
    category: "Transporteurs",
    description: "Suivi des colis standard et points de retrait.",
    connected: true,
  },
  {
    id: "chronopost",
    name: "Chronopost",
    category: "Transporteurs",
    description: "Suivi express et créneaux de livraison.",
    connected: true,
  },
  {
    id: "dpd",
    name: "DPD",
    category: "Transporteurs",
    description: "Suivi détaillé et notifications de tournée.",
    connected: false,
  },
  {
    id: "l2p",
    name: "Livraison 2 personnes",
    category: "Transporteurs",
    description: "Créneaux de livraison volumineuse et prise de rendez-vous.",
    connected: true,
  },
  {
    id: "sms",
    name: "SMS récapitulatif",
    category: "Messagerie",
    description: "Confirmation envoyée au client juste après l'appel.",
    connected: true,
  },
  {
    id: "whatsapp",
    name: "WhatsApp Business",
    category: "Messagerie",
    description: "Envoi du suivi et des photos demandées sur WhatsApp.",
    connected: false,
  },
  {
    id: "email",
    name: "Rapport e-mail quotidien",
    category: "Messagerie",
    description: "Résumé des appels de la veille envoyé chaque matin.",
    connected: true,
  },
  {
    id: "helpdesk",
    name: "Helpdesk SAV",
    category: "Helpdesk",
    description: "Création automatique des tickets dans votre outil support.",
    connected: true,
  },
  {
    id: "crm",
    name: "CRM clients",
    category: "Helpdesk",
    description: "Journalisation de chaque appel dans la fiche client.",
    connected: false,
  },
  {
    id: "webhook",
    name: "Webhooks",
    category: "Développeur",
    description: "Envoi de chaque appel terminé vers votre propre service.",
    connected: false,
  },
  {
    id: "api",
    name: "Clé API",
    category: "Développeur",
    description: "Lecture des appels, commandes et tickets depuis vos outils.",
    connected: true,
  },
];

export const activity: ActivityPoint[] = [
  { day: "Lun", appels: 64, resolus: 51 },
  { day: "Mar", appels: 72, resolus: 59 },
  { day: "Mer", appels: 68, resolus: 54 },
  { day: "Jeu", appels: 81, resolus: 66 },
  { day: "Ven", appels: 77, resolus: 61 },
  { day: "Sam", appels: 39, resolus: 32 },
  { day: "Dim", appels: 14, resolus: 11 },
];

export const calls: CallRecord[] = [
  {
    id: "c-1042",
    date: "2026-09-16T09:12:00.000Z",
    caller: "+33 6 42 18 90 21",
    callerName: "Camille Roussel",
    orderId: "o-4812",
    carrier: "Livraison 2 personnes",
    reason: "suivi",
    durationSec: 118,
    status: "ticket",
    outcome: "Nouveau créneau accepté",
    action: "Créneau 19/09 réservé · SMS envoyé · ticket SAV-3088",
    summary:
      "Retard du canapé d'angle expliqué, livraison reprogrammée au 19 septembre et geste commercial demandé.",
    tags: ["Retard", "Meuble volumineux"],
    sentiment: "neutre",
    transcript: [
      {
        at: "00:00",
        speaker: "agent",
        text: "Meubles Atelier, bonjour ! Vous appelez au sujet d'une commande ?",
      },
      {
        at: "00:04",
        speaker: "client",
        text: "Oui, mon canapé devait arriver lundi et je n'ai aucune nouvelle.",
      },
      {
        at: "00:11",
        speaker: "agent",
        text: "Commande 4812 au nom de Camille Roussel, canapé d'angle Lisbonne. Le transporteur a signalé une tournée saturée lundi.",
      },
      { at: "00:26", speaker: "client", text: "Et donc, c'est reprogrammé à quand ?" },
      {
        at: "00:31",
        speaker: "agent",
        text: "Samedi 19 septembre entre 9h et midi. Je vous réserve ce créneau ?",
      },
      {
        at: "00:40",
        speaker: "client",
        text: "Oui, mais j'aimerais un geste sur les frais de livraison.",
      },
      {
        at: "00:49",
        speaker: "agent",
        text: "C'est noté, j'ouvre une demande auprès du service client et vous recevez le SMS de confirmation du créneau.",
      },
    ],
  },
  {
    id: "c-1041",
    date: "2026-09-16T08:47:00.000Z",
    caller: "+33 7 61 24 09 58",
    callerName: "Théo Marchand",
    orderId: "o-4856",
    carrier: "GLS",
    reason: "suivi",
    durationSec: 54,
    status: "resolu",
    outcome: "Suivi communiqué",
    action: "Lien de suivi envoyé par SMS",
    summary:
      "Deux tables de chevet expédiées le 15, livraison annoncée pour le 19. Lien de suivi GLS envoyé.",
    tags: ["Suivi", "Colis standard"],
    sentiment: "positif",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
      {
        at: "00:03",
        speaker: "client",
        text: "Bonjour, j'ai commandé deux tables de chevet lundi, où en est la livraison ?",
      },
      {
        at: "00:10",
        speaker: "agent",
        text: "Commande 4856, remise à GLS hier matin depuis Roubaix. Livraison annoncée le 19 septembre.",
      },
      { at: "00:22", speaker: "client", text: "Parfait, vous pouvez m'envoyer le suivi ?" },
      {
        at: "00:27",
        speaker: "agent",
        text: "Je vous envoie le lien par SMS tout de suite, numéro GLS-3320877.",
      },
    ],
  },
  {
    id: "c-1040",
    date: "2026-09-16T10:05:00.000Z",
    caller: "+33 7 88 40 12 03",
    callerName: "Sofia Brunet",
    orderId: "o-4835",
    carrier: "Livraison 2 personnes",
    reason: "rdv",
    durationSec: 97,
    status: "resolu",
    outcome: "Rendez-vous déplacé",
    action: "Créneau 22/09 14h–17h · SMS envoyé",
    summary:
      "Livraison du matelas et du sommier déplacée du 18 au 22 septembre, créneau confirmé pendant l'appel.",
    tags: ["Rendez-vous", "Literie"],
    sentiment: "positif",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
      {
        at: "00:03",
        speaker: "client",
        text: "Je dois déplacer la livraison de mon matelas, je ne serai pas là vendredi.",
      },
      {
        at: "00:12",
        speaker: "agent",
        text: "Commande 4835, matelas et sommier, prévue le 18 septembre. Je regarde les créneaux.",
      },
      { at: "00:29", speaker: "agent", text: "Lundi 21 après-midi ou mardi 22 de 14h à 17h." },
      { at: "00:38", speaker: "client", text: "Mardi 22, c'est parfait." },
      {
        at: "00:44",
        speaker: "agent",
        text: "Créneau confirmé, vous recevez le SMS récapitulatif et le transporteur vous préviendra la veille.",
      },
    ],
  },
  {
    id: "c-1039",
    date: "2026-09-15T17:58:00.000Z",
    caller: "+33 6 73 29 41 10",
    callerName: "Yanis Delmas",
    orderId: "o-4790",
    carrier: "Livraison 2 personnes",
    reason: "avarie",
    durationSec: 152,
    status: "ticket",
    outcome: "Échange standard proposé",
    action: "Ticket SAV-3092 priorité haute · lien photos envoyé",
    summary:
      "Hublot du lave-linge fissuré à la livraison. Dossier ouvert, photos demandées, rappel sous 24 heures.",
    tags: ["Avarie", "Électroménager"],
    sentiment: "negatif",
    transcript: [
      {
        at: "00:00",
        speaker: "agent",
        text: "Meubles Atelier, bonjour ! Que puis-je faire pour vous ?",
      },
      {
        at: "00:04",
        speaker: "client",
        text: "J'ai reçu mon lave-linge vendredi et le hublot est fissuré.",
      },
      {
        at: "00:12",
        speaker: "agent",
        text: "Je suis désolée. Commande 4790, livrée le 12 septembre à Toulouse. J'ouvre un dossier immédiatement.",
      },
      {
        at: "00:30",
        speaker: "client",
        text: "Il me faut une solution rapide, je ne peux pas l'utiliser.",
      },
      {
        at: "00:38",
        speaker: "agent",
        text: "L'avarie est déclarée dans les délais, je vous propose un échange standard.",
      },
      {
        at: "01:02",
        speaker: "agent",
        text: "Dossier SAV-3092 créé en priorité haute. Lien pour les photos envoyé par SMS, Nadia vous rappelle sous 24 heures.",
      },
    ],
  },
  {
    id: "c-1038",
    date: "2026-09-15T14:22:00.000Z",
    caller: "+33 5 56 44 20 88",
    callerName: "Pharmacie Victoire",
    orderId: "o-4761",
    carrier: "DPD",
    reason: "retour",
    durationSec: 88,
    status: "resolu",
    outcome: "Étiquette de retour envoyée",
    action: "Étiquette par e-mail · ticket SAV-3075 clôturé",
    summary:
      "Retour d'un fauteuil sur deux, conditions expliquées et étiquette envoyée par e-mail.",
    tags: ["Retour", "Professionnel"],
    sentiment: "neutre",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
      {
        at: "00:04",
        speaker: "client",
        text: "Nous avons reçu deux fauteuils, nous souhaitons en retourner un.",
      },
      {
        at: "00:12",
        speaker: "agent",
        text: "Commande 4761, livrée le 27 août. Vous êtes dans les 30 jours, le retour est possible dans l'emballage d'origine.",
      },
      { at: "00:34", speaker: "client", text: "Quels sont les frais ?" },
      {
        at: "00:38",
        speaker: "agent",
        text: "39 € pour un article volumineux, déduits du remboursement. Je vous envoie l'étiquette par e-mail.",
      },
    ],
  },
  {
    id: "c-1037",
    date: "2026-09-15T11:05:00.000Z",
    caller: "+33 6 11 55 87 32",
    callerName: "Marc Villard",
    orderId: "o-4848",
    carrier: "Chronopost",
    reason: "produit",
    durationSec: 71,
    status: "resolu",
    outcome: "Compatibilité confirmée",
    action: "Fiche technique envoyée par SMS",
    summary:
      "Vérification de la référence du kit de freins pour le véhicule du client, colis en transit pour le 17.",
    tags: ["Question produit", "Pièces auto"],
    sentiment: "positif",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
      {
        at: "00:03",
        speaker: "client",
        text: "Je veux vérifier que la référence BR-4420 correspond bien à mon véhicule.",
      },
      {
        at: "00:14",
        speaker: "agent",
        text: "Commande 4848, kit de freins avant BR-4420, compatible avec le modèle indiqué à la commande.",
      },
      { at: "00:33", speaker: "client", text: "Et la livraison ?" },
      {
        at: "00:36",
        speaker: "agent",
        text: "Le colis est en agence Lyon Est, livraison prévue le 17 septembre. Je vous envoie la fiche technique par SMS.",
      },
    ],
  },
  {
    id: "c-1036",
    date: "2026-09-14T11:26:00.000Z",
    caller: "+33 6 90 03 77 45",
    callerName: "Inès Lemoine",
    orderId: "o-4802",
    carrier: "Livraison 2 personnes",
    reason: "reclamation",
    durationSec: 64,
    status: "transfere",
    outcome: "Transféré au service réclamations",
    action: "Transfert vers Julien · ticket SAV-3081",
    summary:
      "Demande de remboursement pour une rayure sur un réfrigérateur livré. Escalade immédiate vers un conseiller.",
    tags: ["Réclamation", "Remboursement"],
    sentiment: "negatif",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
      {
        at: "00:03",
        speaker: "client",
        text: "Mon réfrigérateur est rayé sur la porte, je veux un remboursement, pas un échange.",
      },
      {
        at: "00:14",
        speaker: "agent",
        text: "Commande 4802, livrée et installée le 11 septembre à Rennes.",
      },
      {
        at: "00:29",
        speaker: "agent",
        text: "Une demande de remboursement demande l'accord d'un conseiller. Je vous passe Julien immédiatement, avec votre dossier.",
      },
    ],
  },
  {
    id: "c-1035",
    date: "2026-09-14T08:40:00.000Z",
    caller: "+33 6 25 71 33 08",
    callerName: null,
    orderId: null,
    carrier: null,
    reason: "suivi",
    durationSec: 0,
    status: "rappel",
    outcome: "Appel raccroché avant réponse",
    action: "Rappel automatique proposé par SMS",
    summary:
      "Appel interrompu à la deuxième sonnerie. SMS envoyé avec un lien pour être rappelé ou suivre sa commande.",
    tags: ["Rappel"],
    sentiment: "neutre",
    transcript: [
      { at: "00:00", speaker: "agent", text: "Meubles Atelier, bonjour !" },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Statistiques et utilitaires                                         */
/* ------------------------------------------------------------------ */

export const dashboardStats = {
  appelsTraites: 415,
  resolusSansHumain: 78,
  commandesRetrouvees: 372,
  ticketsOuverts: 46,
  rdvModifies: 61,
  tauxTransfert: 12,
  dureeMoyenneSec: 94,
  minutesConsommees: 648,
  minutesIncluses: 1200,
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

export function formatDay(iso: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}

export function formatEuro(amount: number): string {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function getOrder(orderId: string | null): Order | null {
  if (!orderId) return null;
  return orders.find((order) => order.id === orderId) ?? null;
}

export function getCallsForOrder(orderId: string): CallRecord[] {
  return calls.filter((call) => call.orderId === orderId);
}

export function getTicketsForOrder(orderId: string): SupportTicket[] {
  return tickets.filter((ticket) => ticket.orderId === orderId);
}

/** Configuration complète par défaut, modèles d'intentions inclus. */
export function createDefaultAgentConfig(): AgentConfig {
  return {
    ...defaultAgentConfig,
    hours: defaultAgentConfig.hours.map((h) => ({ ...h })),
    knowledge: defaultAgentConfig.knowledge.map((k) => ({ ...k })),
    transfers: defaultAgentConfig.transfers.map((t) => ({ ...t })),
    intents: intentTemplates.map((i) => ({ ...i, keywords: [...i.keywords] })),
  };
}
