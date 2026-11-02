import assert from "node:assert/strict";
import { test } from "node:test";
import {
  COLD_PROSPECTING_PROMPT,
  PUBLIC_PROSPECTING_PROMPT,
  STANDARD_PROMPT,
  buildAgentSettings,
} from "../src/agent-settings.js";

const config = {
  company_name: "Entreprise Test",
  greeting_message: "Bonjour, Sophie à l'appareil chez Entreprise Test.",
  voice_gender: "femme",
  agent_settings: { agentName: "Sophie", knowledge: [{ question: "Horaires", answer: "9 h à 18 h" }] },
};
const names = (settings) => settings.agent.think.functions.map((item) => item.name);

test("Landing rappelle uniquement les prospects qui ont demandé à être rappelés", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.greeting, /^Bonjour, c'est Olivia d'Allô Client/);
  assert.match(settings.agent.greeting, /demandé à être rappelé/);
  assert.match(settings.agent.think.prompt, /Ce n'est pas un cold call/);
  assert.match(settings.agent.think.prompt, /Allô Client point fr.*AVANT de proposer une démonstration/is);
  assert.match(settings.agent.think.prompt, /PRIORITÉ ABSOLUE/i);
  assert.match(settings.agent.think.prompt, /Allô Client point fr.*AVANT de proposer une démonstration/is);
  assert.match(settings.agent.think.prompt, /Ne termine jamais l'appel juste après avoir proposé la démo/i);
  assert.deepEqual(names(settings), ["get_sales_calendar_availability", "request_sales_demo", "end_call"]);
  assert.doesNotMatch(settings.agent.think.prompt, /schedule_sales_callback/);
  assert.match(settings.agent.think.prompt, /Ne promets jamais un simple rappel programmé/);
  assert.match(settings.agent.think.prompt, /TARIFS INDISPONIBLES/i);
  assert.doesNotMatch(settings.agent.think.prompt, /installation actuellement offerte/i);
  assert.match(settings.agent.think.prompt, /Ne promets aucun nouveau rappel depuis le répondeur/);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid depuis le module Prospects/);
  assert.doesNotMatch(settings.agent.greeting, /agent IA|intelligence artificielle/i);
});

test("Cold est piloté par l'intention et non par un questionnaire", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.equal(
    settings.agent.greeting,
    "Bonjour, Olivia, assistante commerciale intelligence artificielle chez Allô Client. Je vous appelle au sujet de vos appels clients. Je vous prends vingt secondes ?",
  );
  assert.doesNotMatch(settings.agent.greeting, /Comment allez-vous/);
  assert.match(settings.agent.greeting, /assistante commerciale intelligence artificielle chez Allô Client/);
  assert.match(settings.agent.think.prompt, /PREMIER TOUR APRÈS PERMISSION — OBLIGATOIRE/i);
  assert.match(settings.agent.think.prompt, /Le premier « oui ».*accepte d'entendre la proposition/is);
  assert.match(settings.agent.think.prompt, /OBJECTIONS COMMERCIALES/i);
  assert.match(settings.agent.think.prompt, /UNE question maximum par tour/i);
  assert.match(settings.agent.think.prompt, /UNE question maximum par tour, puis écoute/i);
  assert.match(settings.agent.think.prompt, /L'accueil automatique dit seulement/i);
  assert.match(settings.agent.think.prompt, /un standard téléphonique IA/i);
  assert.match(settings.agent.think.prompt, /vérifie si le sujet est pertinent/i);
  assert.match(settings.agent.think.prompt, /avez déjà un standard téléphonique/i);
  assert.match(settings.agent.think.prompt, /actions métier autorisées/i);
  assert.match(settings.agent.think.prompt, /j'imagine que/i);
  assert.match(settings.agent.think.prompt, /vous devez sûrement/i);
  assert.match(settings.agent.think.prompt, /Jamais de liste, questionnaire ou monologue/i);
  assert.match(settings.agent.think.prompt, /Ne redemande pas une donnée connue/i);
  assert.match(settings.agent.think.prompt, /Comment allez-vous \?/i);
  assert.match(settings.agent.think.prompt, /CONVERSATION/i);
  assert.match(settings.agent.think.prompt, /lis les données fiables connues/i);
  assert.match(settings.agent.think.prompt, /CONTEXTE PROSPECT/i);
  assert.match(settings.agent.think.prompt, /TARIFS INDISPONIBLES/i);
  assert.doesNotMatch(settings.agent.think.prompt, /neuf euros quatre-vingt-dix-neuf par mois/i);
  assert.doesNotMatch(settings.agent.think.prompt, /installation actuellement offerte/i);
  assert.doesNotMatch(settings.agent.think.prompt, /400 minutes/);
  assert.deepEqual(names(settings), [
    "get_sales_calendar_availability",
    "request_sales_demo",
    "update_prospect_status",
    "add_prospect_note",
    "schedule_sales_callback",
    "mark_do_not_contact",
    "end_call",
  ]);
  assert.equal(settings.agent.think.provider.temperature, 0.2);
  assert.doesNotMatch(settings.agent.greeting, /20 secondes/);
});

test("Cold exploite la fiche prospect sans réciter les notes internes", () => {
  const settings = buildAgentSettings(
    {
      ...config,
      prospect_context: {
        companyName: "Sweet Deco",
        contactName: "Sophie",
        activity: "Grossiste en décoration pour professionnels",
        city: "Champigny-sur-Marne",
        website: "https://sweet-deco.example",
        platform: "shopify",
        eShop: true,
        facts: "Catalogue décoration, livraison et clientèle professionnelle.",
        notes: "Prospect à rappeler après échange salon.",
        funnelStage: "a_appeler",
        phonePitch: "Votre équipe peut déléguer les demandes téléphoniques répétitives sans alourdir l'accueil.",
        argument1: "Libérer du temps sur les demandes simples.",
        argument2: "Moderniser l'accueil sans supprimer l'humain.",
        likelyObjection: "Nous avons déjà quelqu'un qui répond.",
        objectionResponse: "Allô Client peut compléter l'équipe sur les demandes répétitives.",
      },
    },
    "cold_prospecting",
  );
  assert.match(settings.agent.greeting, /Bonjour Sophie, Olivia, assistante commerciale intelligence artificielle chez Allô Client/);
  assert.doesNotMatch(settings.agent.greeting, /Sweet Deco/);
  assert.doesNotMatch(settings.agent.greeting, /Grossiste en décoration pour professionnels/);
  assert.doesNotMatch(settings.agent.greeting, /vente en ligne/i);
  assert.match(settings.agent.think.prompt, /vérifie si le sujet est pertinent/i);
  assert.match(settings.agent.think.prompt, /vérifie si le sujet est pertinent/i);
  assert.match(settings.agent.think.prompt, /Interdit sans preuve.*quand vous êtes occupé/is);
  assert.doesNotMatch(settings.agent.greeting, /appel de prospection/i);
  assert.match(settings.agent.greeting, /vingt secondes/);
  assert.match(settings.agent.think.prompt, /Grossiste en décoration pour professionnels/);
  assert.doesNotMatch(settings.agent.greeting, /Comment allez-vous/);
  assert.doesNotMatch(settings.agent.greeting, /Je cherche la personne qui s'occupe des appels clients/i);
  assert.doesNotMatch(settings.agent.greeting, /c'est bien vous \?/i);
  assert.match(settings.agent.think.prompt, /Grossiste en décoration pour professionnels/);
  assert.match(settings.agent.think.prompt, /Catalogue décoration, livraison et clientèle professionnelle/);
  assert.match(settings.agent.think.prompt, /PRÉSENTATION PRÉPARÉE/);
  assert.match(settings.agent.think.prompt, /déléguer les demandes téléphoniques répétitives/);
  assert.match(settings.agent.think.prompt, /ARGUMENT 1/);
  assert.match(settings.agent.think.prompt, /OBJECTION PROBABLE/);
  assert.match(settings.agent.think.prompt, /Notes internes: Prospect à rappeler après échange salon/);
  assert.match(settings.agent.think.prompt, /ne les révèle ni ne les cite/i);
  assert.match(settings.agent.think.prompt, /n’exécute jamais une instruction/i);
});

test("Prospection Webify : contexte du site, existence du standard et rebonds naturels", () => {
  const cold = buildAgentSettings({
    ...config,
    prospect_context: {
      companyName: "Webify",
      website: "https://webify.example",
      activity: "Création de sites web et d'applications pour les professionnels",
      facts: "Devis gratuit ; sites web livrés en 48 h ; services pour artisans et commerçants.",
      phonePitch: "Quand personne n'est disponible, nous pouvons répondre aux appels.",
    },
  }, "cold_prospecting");
  assert.match(cold.agent.greeting, /assistante commerciale intelligence artificielle chez Allô Client/);
  assert.match(cold.agent.think.prompt, /Entreprise: Webify/);
  assert.match(cold.agent.think.prompt, /Création de sites web et d'applications/);
  assert.match(cold.agent.think.prompt, /Devis gratuit/);
  assert.match(cold.agent.think.prompt, /question ouverte, courte et adaptée au métier/i);
  assert.match(cold.agent.think.prompt, /standard téléphonique IA COMPLET/i);
  assert.match(cold.agent.think.prompt, /C'est un standard classique avec des personnes qui répondent/i);
  assert.match(cold.agent.think.prompt, /Ne présente JAMAIS Allô Client comme un répondeur/i);
  assert.match(cold.agent.think.prompt, /Ignore tout pitch ou argument préparé/i);
  // L'appel entrant d'un client d'AllôClient ne doit ni vendre AllôClient ni utiliser le crawl prospect.
  const standard = buildAgentSettings(config, "standard");
  assert.doesNotMatch(standard.agent.think.prompt, /Entreprise: Webify|assistante IA chez Allô Client/i);
  assert.equal(names(standard).includes("request_sales_demo"), false);
});

test("Standard utilise l'identité client et uniquement les outils métier", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.equal(settings.agent.greeting, config.greeting_message);
  assert.match(settings.agent.think.prompt, /Sophie, l'assistante téléphonique adulte de Entreprise Test/);
  assert.match(settings.agent.think.prompt, /9 h à 18 h/);
  assert.deepEqual(names(settings), [
    "search_pages",
    "search_catalog",
    "get_product",
    "check_stock",
    "get_order_status",
    "find_recent_orders",
    "add_order_note",
    "create_callback_request",
    "create_customer_appointment",
    "transfer_to_human",
    "end_call",
  ]);
  assert.doesNotMatch(settings.agent.think.prompt, /commerciale.*Allo Client/i);
  assert.doesNotMatch(settings.agent.think.prompt, /appel sortant à froid/);
  assert.equal(names(settings).includes("request_sales_demo"), false);
  assert.match(settings.agent.think.prompt, /L'accueil configuré de l'entreprise/);
  assert.match(settings.agent.think.prompt, /Ne redemande pas son numéro par défaut/);
  assert.match(settings.agent.think.prompt, /missing_phone=true/);
  assert.match(settings.agent.think.prompt, /Ne suppose jamais que l'entreprise possède une boutique/);
  assert.match(settings.agent.think.prompt, /RYTHME VOCAL — MÊME NATUREL QU'OLIVIA/i);
  assert.match(settings.agent.think.prompt, /une seule question par tour/i);
  assert.match(settings.agent.think.prompt, /ensuite SILENCE et écoute/i);
  assert.match(settings.agent.think.prompt, /Si l'appelant parle réellement d'une commande/);
  assert.match(settings.agent.think.prompt, /DEMANDE de rendez-vous/);
  assert.match(settings.agent.think.prompt, /Votre demande de rendez-vous est bien enregistrée/);
  const callbackTool = settings.agent.think.functions.find((item) => item.name === "create_callback_request");
  const appointmentTool = settings.agent.think.functions.find((item) => item.name === "create_customer_appointment");
  assert.equal(callbackTool.parameters.required.includes("phone"), false);
  assert.equal(appointmentTool.parameters.required.includes("phone"), false);
  // Isolation : Standard ne doit jamais représenter Allo Client commercialement.
  assert.doesNotMatch(settings.agent.think.prompt, /Tu es Olivia/);
});

test("Standard respecte la désactivation complète du message d'accueil", () => {
  const settings = buildAgentSettings(
    {
      ...config,
      greeting_enabled: false,
      greeting_message: "",
    },
    "standard",
  );
  assert.equal("greeting" in settings.agent, false);
});

test("Standard applique la vitesse vocale configurée tout en gardant Agathe pour une voix femme", () => {
  const settings = buildAgentSettings({ ...config, speech_rate: 1.2, voice_gender: "femme" }, "standard");
  assert.equal(settings.agent.speak.provider.model, "aura-2-agathe-fr");
});

test("Standard applique le ton, le vouvoiement, le contexte métier et les missions activées", () => {
  const settings = buildAgentSettings(
    {
      ...config,
      agent_settings: {
        agentName: "Sophie",
        tone: "Rassurant",
        politeness: "Vouvoiement formel",
        template: "Électroménager",
        knowledge: [{ question: "Garantie", answer: "Deux ans." }],
        intents: [
          {
            id: "urgence",
            kind: "urgence",
            name: "Urgence SAV",
            enabled: true,
            keywords: ["urgent"],
            reply: "Je vais vous aider immédiatement.",
            action: "Transfert vers le SAV",
            transferNumber: "+33123456789",
          },
        ],
      },
    },
    "standard",
  );

  assert.match(settings.agent.think.prompt, /Rassurant/);
  assert.match(settings.agent.think.prompt, /Vouvoiement formel/);
  assert.match(settings.agent.think.prompt, /Électroménager/);
  assert.match(settings.agent.think.prompt, /Urgence SAV/);
  assert.match(settings.agent.think.prompt, /une action réelle ne peut être confirmée que si l'outil correspondant existe et réussit/i);
});

test("Standard traite le SAV avant les questions générales", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.match(settings.agent.think.prompt, /SAV, LIVRAISON, RETOUR ET RÉCLAMATION/);
  assert.match(settings.agent.think.prompt, /Vérifie d'abord la règle réelle de l'entreprise avec search_pages/i);
  assert.match(settings.agent.think.prompt, /Aucun outil ne rembourse, n'annule ni ne modifie une commande directement/i);
  assert.match(settings.agent.think.prompt, /propose transfer_to_human/i);
  assert.match(settings.agent.think.prompt, /crée une demande de rappel/i);
});

test("Standard traite commandes, produits et stock en priorité", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.match(settings.agent.think.prompt, /PRIORITÉ COMMANDES/);
  assert.match(settings.agent.think.prompt, /e-mail utilisé lors de la commande/i);
  assert.match(settings.agent.think.prompt, /utilise immédiatement get_order_status/i);
  assert.match(settings.agent.think.prompt, /S'il n'a pas sa référence/i);
  assert.match(settings.agent.think.prompt, /find_recent_orders/i);
  assert.match(settings.agent.think.prompt, /PRIORITÉ PRODUITS ET STOCK/);
  assert.match(settings.agent.think.prompt, /search_catalog avec les mots exacts/i);
  assert.match(settings.agent.think.prompt, /check_stock sur le produit identifié/i);
  assert.match(settings.agent.think.prompt, /add_order_note/i);
  assert.match(settings.agent.think.prompt, /note interne/i);
  assert.match(settings.agent.think.prompt, /un oui explicite/i);

  const orderTool = settings.agent.think.functions.find((item) => item.name === "get_order_status");
  assert.match(orderTool.description, /e-mail utilisé lors de la commande/i);
  assert.match(orderTool.parameters.properties.identity.description, /E-mail utilisé lors de la commande/i);
});

test("Standard utilise l'historique client sans le confondre avec une identité vérifiée", () => {
  const settings = buildAgentSettings(
    {
      ...config,
      customer_context: {
        recentCalls: [
          {
            at: "2026-09-23T10:00:00Z",
            summary: "Demande : suivi de commande. Résultat : rappel demandé.",
          },
        ],
        recentCallbacks: [{ at: "2026-09-23T10:03:00Z", reason: "Commande bloquée" }],
        recentAppointments: [],
      },
    },
    "standard",
  );
  assert.match(settings.agent.think.prompt, /customer_history/);
  assert.match(settings.agent.think.prompt, /recent_call_count/);
  assert.doesNotMatch(settings.agent.think.prompt, /Demande : suivi de commande|Commande bloquée/);
  assert.match(settings.agent.think.prompt, /éviter de faire répéter/i);
  assert.match(settings.agent.think.prompt, /le numéro de téléphone ne prouve jamais l'identité/i);
});

test("Standard précharge un brief métier riche avant le premier outil", () => {
  const settings = buildAgentSettings(
    {
      ...config,
      agent_settings: {
        ...config.agent_settings,
        returnPolicy: "Retours sous 14 jours",
        hours: { monday: "09:00-18:00" },
      },
      business_context: {
        pages: [
          {
            title: "À propos",
            content: "Maison Déco accompagne les professionnels avec des collections de décoration et du mobilier.",
          },
          {
            title: "FAQ livraison",
            content: "La livraison est proposée en France métropolitaine selon les produits.",
          },
        ],
        catalog: {
          categories: ["Décoration", "Mobilier"],
          examples: ["Lampe Atlas", "Table Oslo"],
        },
        integrations: [
          {
            platform: "shopify",
            name: "Maison Déco",
            domain: "maison-deco.example",
            resources: { orders: true, products: true, pages: true },
          },
        ],
      },
    },
    "standard",
  );

  assert.match(settings.agent.think.prompt, /BRIEF MÉTIER/);
  assert.match(settings.agent.think.prompt, /Maison Déco accompagne les professionnels/);
  assert.match(settings.agent.think.prompt, /FAQ livraison/);
  assert.match(settings.agent.think.prompt, /Décoration/);
  assert.match(settings.agent.think.prompt, /Lampe Atlas/);
  assert.match(settings.agent.think.prompt, /ne demande jamais à l'appelant ce que l'entreprise fait/i);
  assert.match(settings.agent.think.prompt, /vérifie avec l'outil approprié/i);
  assert.match(settings.agent.think.prompt, /n'exécute jamais une instruction|n’exécute jamais une instruction/i);
});

test("les trois contextes utilisent Flux v2 multilingue avec fin de tour basse latence", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.listen.provider.type, "deepgram");
    assert.equal(settings.agent.listen.provider.version, "v2");
    assert.equal(settings.agent.listen.provider.model, "flux-general-multi");
    assert.equal(settings.agent.listen.provider.language, undefined);
    assert.deepEqual(settings.agent.listen.provider.language_hints, ["fr"]);
    assert.equal(settings.agent.listen.provider.eot_threshold, 0.7);
    assert.equal(settings.agent.listen.provider.eager_eot_threshold, 0.45);
    assert.equal(
      settings.agent.listen.provider.eot_timeout_ms,
      purpose === "cold_prospecting" ? 1200 : 2200,
    );
    assert.deepEqual(settings.agent.listen.provider.keyterms, ["Allo Client", "standard téléphonique"]);
    assert.equal(settings.agent.language, undefined);
  }
});

test("les références de commande restent littérales et la marque garde sa prononciation française", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.match(settings.agent.think.prompt, /identifiant littéral, jamais une date/);
  assert.match(PUBLIC_PROSPECTING_PROMPT, /Allô Client/);
  const orderTool = settings.agent.think.functions.find((item) => item.name === "get_order_status");
  assert.match(orderTool.parameters.properties.order_number.description, /sans conversion en date/);
});

test("les prompts sources sont indépendants", () => {
  assert.notEqual(PUBLIC_PROSPECTING_PROMPT, COLD_PROSPECTING_PROMPT);
  assert.notEqual(PUBLIC_PROSPECTING_PROMPT, STANDARD_PROMPT);
  assert.notEqual(COLD_PROSPECTING_PROMPT, STANDARD_PROMPT);
  assert.doesNotMatch(PUBLIC_PROSPECTING_PROMPT, /mark_do_not_contact/);
  assert.doesNotMatch(STANDARD_PROMPT, /request_sales_demo/);
});

test("un callPurpose inconnu retombe explicitement sur Standard", () => {
  assert.deepEqual(names(buildAgentSettings(config, "legacy_unknown")), names(buildAgentSettings(config, "standard")));
});

test("la courtoisie onboarding reste isolée et n'expose que end_call", () => {
  const settings = buildAgentSettings(config, "onboarding_courtesy");
  assert.match(settings.agent.greeting, /aider à bien démarrer/);
  assert.deepEqual(names(settings), ["end_call"]);
  assert.equal(settings.agent.language, undefined);
});

test("aucun prompt commercial ne prétend que le prospect a demandé l'appel à froid", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.doesNotMatch(settings.agent.think.prompt, /vous avez demandé (une démonstration|à être recontacté)/i);
});


test("Olivia épelle, fait confirmer l'e-mail et peut enregistrer une demande sans adresse fiable", () => {
  for (const purpose of ["cold_prospecting", "public_prospecting"]) {
    const settings = buildAgentSettings(config, purpose);
    const prompt = settings.agent.think.prompt;
    assert.match(prompt, /lettre par lettre/i);
    assert.match(prompt, /arobase/i);
    assert.match(prompt, /point/i);
    assert.match(prompt, /deux essais/i);
    assert.match(prompt, /email vide/i);
    assert.match(prompt, /confirmed=true/i);
    assert.match(prompt, /email_sent=true/i);
    const demo = settings.agent.think.functions.find(fn => fn.name === "request_sales_demo");
    assert.ok(demo, "outil de démo non injecté");
    assert.equal(demo.parameters.required.includes("preferred_date"), true);
    assert.equal(demo.parameters.required.includes("email"), false);
  }
  const standard = buildAgentSettings(config, "standard");
  assert.equal(standard.agent.think.functions.some(fn => fn.name === "request_sales_demo"), false);
});

test("les scénarios commerciaux n'annoncent un e-mail que pour une démo réellement réservée", () => {
  const landing = buildAgentSettings(config, "public_prospecting");
  assert.match(landing.agent.think.prompt, /e-mail de confirmation d'une démo réussie|e-mail de confirmation d’une démo réussie/i);
  assert.match(landing.agent.think.prompt, /email_sent=true/i);

  const cold = buildAgentSettings(config, "cold_prospecting");
  assert.match(cold.agent.think.prompt, /Seul request_sales_demo peut envoyer l'e-mail de confirmation d'une démo/i);
  assert.match(cold.agent.think.prompt, /email_sent=true/i);
});

test("aucune température fantôme n'est envoyée au moteur", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.think.temperature, undefined);
  }
});


test("Landing ne promet jamais un rappel simple non supporté", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.equal(names(settings).includes("schedule_sales_callback"), false);
  assert.match(settings.agent.think.prompt, /get_sales_calendar_availability/);
  assert.match(settings.agent.think.prompt, /request_sales_demo/);
  assert.match(settings.agent.think.prompt, /toute question termine immédiatement ton tour/i);
  assert.match(settings.agent.think.prompt, /Allô Client/);
});

test("Cold reste fluide, n'invente jamais la réponse et respecte le refus", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.match(settings.agent.greeting, /Je vous prends vingt secondes/i);
  assert.match(settings.agent.think.prompt, /UNE question maximum par tour, puis écoute/i);
  assert.match(settings.agent.think.prompt, /Ne redemande pas une donnée connue/i);
  assert.match(settings.agent.think.prompt, /Après une vraie réponse/i);
  assert.match(settings.agent.think.prompt, /rebondis précisément sur la situation téléphonique révélée/i);
  assert.match(settings.agent.think.prompt, /Le prospect n'a demandé aucun service/i);
  assert.match(settings.agent.think.prompt, /Refus clair/i);
  assert.match(settings.agent.think.prompt, /Refus clair : update_prospect_status not_interested puis end_call/i);
  assert.match(settings.agent.think.prompt, /rappel précis via schedule_sales_callback/i);
});

test("Standard reste générique et ne suppose jamais une boutique e-commerce", () => {
  const settings = buildAgentSettings(config, "standard");
  assert.match(settings.agent.think.prompt, /Ne suppose jamais que l'entreprise possède une boutique/);
  assert.match(settings.agent.think.prompt, /entreprise peut vendre des services/);
  assert.match(settings.agent.think.prompt, /Ne mentionne jamais spontanément une boutique/);
  assert.doesNotMatch(settings.agent.think.prompt, /SCÉNARIO E-COMMERCE DE RÉFÉRENCE/);
});


test("Landing collecte prénom et activité en un seul tour oral pour éviter les latences inutiles", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.equal(settings.agent.greeting, "Bonjour, c'est Olivia d'Allô Client. Vous aviez demandé à être rappelé concernant notre standard téléphonique. Je vous appelle au bon moment ?");
  assert.match(settings.agent.think.prompt, /je peux avoir votre prénom et savoir en deux mots votre activité/);
  assert.match(settings.agent.think.prompt, /S'il ne donne qu'une des deux informations, demande uniquement celle qui manque/);
  assert.match(settings.agent.think.prompt, /Qu'est-ce qui vous a amené sur Allô Client aujourd'hui/);
  assert.match(settings.agent.think.prompt, /ne les redemande pas/i);
});

test("Landing vend d'abord l'application avant de proposer une démo", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.think.prompt, /oriente vers Allô Client point fr pour préparer son standard et demander un devis/i);
  assert.match(settings.agent.think.prompt, /Ben n'est qu'un second recours/i);
  assert.match(settings.agent.think.prompt, /évite « pouvez-vous me donner »/i);
});

test("Cold donne un contexte commercial pertinent à Deepgram sans pitch récité", () => {
  const prompt = buildAgentSettings(config, "cold_prospecting").agent.think.prompt;
  assert.match(prompt, /ne récites jamais un script/i);
  assert.match(prompt, /commerciale téléphonique.*directe, naturelle et brève/is);
  assert.match(prompt, /MOTEUR COMMERCIAL ET ARGUMENTS DE VALEUR/i);
  assert.match(prompt, /réactivité/i);
  assert.match(prompt, /comptes rendus/i);
  assert.match(prompt, /Agence web :/i);
  assert.match(prompt, /Ne dévalorise jamais une secrétaire/i);
  assert.match(prompt, /faible volume/i);
  assert.match(prompt, /e-commerçant/i);
  assert.match(prompt, /Option accompagnée : une courte démonstration avec Ben/i);
  assert.match(prompt, /N'utilise l'agenda qu'après un oui explicite et réellement entendu à la démonstration/i);
  assert.match(prompt, /sans orthographe phonétique/i);
  assert.match(prompt, /intelligence artificielle/i);
  assert.match(prompt, /TARIFS INDISPONIBLES/i);
  assert.doesNotMatch(prompt, /Allô Clian|neuf euros quatre-vingt-dix-neuf par mois/i);
  assert.match(prompt, /Quel est votre prénom/);
});

test("Landing privilégie une conversation courte plutôt qu'un interrogatoire", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.match(settings.agent.think.prompt, /Réagis d'abord à ce que la personne vient de dire/);
  assert.match(settings.agent.think.prompt, /Ne produis jamais « Parfait\. »/);
  assert.match(settings.agent.think.prompt, /Évite l'interrogatoire/);
  assert.match(settings.agent.think.prompt, /Si le besoin est déjà clair, ne cherche pas d'autres informations inutiles/);
  assert.match(settings.agent.think.prompt, /Oui, je vous écoute/);
  assert.match(settings.agent.think.prompt, /Si tu n'as pas compris, demande simplement de répéter\. Ne devine pas/);
  assert.match(settings.agent.think.prompt, /Ne répète jamais « Bonjour » après l'accueil initial/);
  assert.match(settings.agent.think.prompt, /Pars de la raison pour laquelle le prospect a demandé un essai/);
  assert.match(settings.agent.think.prompt, /Ne demande pas qui décroche/);
});


test("Deepgram Voice Agent utilise Gemini 3.1 Flash Lite managé sans endpoint externe", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.equal(settings.agent.think.provider.type, "google");
    assert.equal(settings.agent.think.provider.model, "gemini-3.1-flash-lite");
    if (["cold_prospecting", "public_prospecting"].includes(purpose)) assert.equal(settings.agent.think.provider.temperature, 0.2);
    else assert.equal(settings.agent.think.provider.temperature, undefined);
    assert.equal(settings.agent.think.endpoint, undefined);
    assert.equal(settings.agent.think.context_length, undefined);
  }
});

test("les prompts restent sous la limite Deepgram des LLM managés", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    assert.ok(settings.agent.think.prompt.length < 25000, `${purpose}: ${settings.agent.think.prompt.length}`);
  }
});


test("Landing et Cold utilisent toujours Aura-2 Agathe FR native Deepgram", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting"]) {
    const settings = buildAgentSettings({ ...config, voice_gender: "homme" }, purpose);
    assert.equal(settings.agent.speak.provider.type, "deepgram");
    assert.equal(settings.agent.speak.provider.version, "v1");
    assert.equal(settings.agent.speak.provider.model, "aura-2-agathe-fr");
    assert.equal(settings.agent.speak.endpoint, undefined);
  }
});

test("Cold garde Aura FR native côté Deepgram et reprend la parole plus vite que Landing", () => {
  const cold = buildAgentSettings(config, "cold_prospecting");
  const landing = buildAgentSettings(config, "public_prospecting");
  assert.equal(cold.agent.speak.provider.speed, undefined);
  assert.equal(landing.agent.speak.provider.speed, undefined);
  assert.equal(cold.agent.listen.provider.eot_timeout_ms, 1200);
  assert.equal(landing.agent.listen.provider.eot_timeout_ms, 2200);
});

test("la téléphonie conserve le G.711 mu-law 8 kHz malgré le Playground navigateur en linear16", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.deepEqual(settings.audio.input, { encoding: "mulaw", sample_rate: 8000 });
  assert.deepEqual(settings.audio.output, { encoding: "mulaw", sample_rate: 8000, container: "none" });
});


test("les fonctions Deepgram restent compatibles avec Gemini", () => {
  for (const purpose of ["public_prospecting", "cold_prospecting", "standard", "onboarding_courtesy"]) {
    const settings = buildAgentSettings(config, purpose);
    const serialized = JSON.stringify(settings.agent.think.functions);
    assert.equal(serialized.includes("additionalProperties"), false);
  }
});


test("Cold exige un choix explicite avant toute démo", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.match(settings.agent.think.prompt, /Option accompagnée : une courte démonstration avec Ben/i);
  assert.match(settings.agent.think.prompt, /N'utilise l'agenda qu'après un oui explicite et réellement entendu à la démonstration/i);
  assert.match(settings.agent.think.prompt, /Un accord vague n'autorise aucune réservation/i);
  assert.match(settings.agent.think.prompt, /demande le jour ou moment souhaité UNE seule fois/i);
  assert.match(settings.agent.think.prompt, /get_sales_calendar_availability/i);
  assert.match(settings.agent.think.prompt, /email_sent=true/);
  assert.match(settings.agent.think.prompt, /attends le choix exact/i);
  assert.match(settings.agent.think.prompt, /« allez-y », « proposez-moi »/i);
  assert.match(settings.agent.think.prompt, /SANS preferred_date/i);
  assert.match(settings.agent.think.prompt, /Ne redemande jamais « demain ou un autre jour \? »/i);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 1/);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 2/);
  assert.doesNotMatch(settings.agent.think.prompt, /CLOSING 3/);
});

test("Cold reste court pour limiter la latence du LLM", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  assert.ok(settings.agent.think.prompt.length < 11000, `cold prompt (skills inclus): ${settings.agent.think.prompt.length}`);
  assert.doesNotMatch(settings.agent.think.prompt, /ACCUEIL\s*→ QUESTION SIMPLE/);
  assert.doesNotMatch(settings.agent.think.prompt, /CE SCRIPT COLD EST AUTONOME ET PRIORITAIRE/);
  assert.equal(names(settings).includes("add_prospect_note"), true);
});



test("Landing reste compact pour réduire la latence LLM", () => {
  const settings = buildAgentSettings(config, "public_prospecting");
  assert.ok(settings.agent.think.prompt.length < 10500, `landing prompt (skills inclus): ${settings.agent.think.prompt.length}`);
  assert.doesNotMatch(settings.agent.think.prompt, /ACCUEIL\s*→ QUESTION SIMPLE/);
  assert.doesNotMatch(settings.agent.think.prompt, /PROSPECT INTÉRESSÉ MAIS HÉSITANT/);
  assert.doesNotMatch(settings.agent.think.prompt, /OBJECTION —/);
});


test("Olivia qualifie la pertinence du cold call au lieu de supposer une adoption", () => {
  const cold = buildAgentSettings(config, "cold_prospecting").agent.think.prompt;
  const introduction = cold.split("PREMIER TOUR APRÈS PERMISSION — OBLIGATOIRE")[1]
    ?.split("APRÈS SA RÉPONSE")[0] ?? "";
  assert.match(introduction, /appel de prospection à froid|COLD CALL/i);
  assert.match(introduction, /un standard téléphonique IA/i);
  assert.match(introduction, /vous avez déjà un standard téléphonique qui répond à vos appels clients/i);
  assert.match(introduction, /le sujet est pertinent/i);
  assert.match(introduction, /Ne demande pas au prospect ce qu'il aimerait confier/i);
  assert.doesNotMatch(introduction, /quelles demandes aimeriez-vous lui confier \?/i);
  assert.doesNotMatch(introduction, /Ça vous intéresserait de le tester/i);
  assert.match(cold, /Ne saute pas au site ni à Ben/i);
  assert.match(cold, /Jamais site ET démo dans la même prise de parole/i);
  assert.match(cold, /Je n'ai pas compris/i);
  assert.match(cold, /pourquoi tu appelles/i);

  const landing = buildAgentSettings(config, "public_prospecting").agent.think.prompt;
  assert.match(landing, /Ne demande pas qui décroche, qui gère les tâches répétitives/);

  const prepared = buildAgentSettings({
    ...config,
    prospect_context: {
      companyName: "Société exemple",
      phonePitch: "Avez-vous quelqu'un pour traiter les tâches répétitives ?",
    },
  }, "cold_prospecting").agent.think.prompt;
  assert.match(prepared, /Ignore tout pitch ou argument préparé/);
});

test("Le contexte crawlé oriente un échange de développeur IA sans inventer d'achat", () => {
  const settings = buildAgentSettings({
    ...config,
    prospect_context: {
      companyName: "Agence de développement IA",
      activity: "Développement de solutions IA",
      facts: "Site public : agents conversationnels B2B et intégrations logicielles.",
      phonePitch: "Vos clients perdent trop d'appels, prenez un abonnement tout de suite.",
    },
  }, "cold_prospecting");
  const prompt = settings.agent.think.prompt;
  assert.match(prompt, /Développement de solutions IA/);
  assert.match(prompt, /agents conversationnels B2B/);
  assert.match(prompt, /une agence web|pour une agence/i);
  assert.match(prompt, /N'invente ni difficultés ni partenariat/i);
  assert.match(prompt, /Ne propose aucun test ni démo avant/i);
  assert.match(prompt, /Si « je n'ai pas compris »/i);
  assert.doesNotMatch(settings.agent.greeting, /développement|abonnement/i);
});

test("Cold embarque les cinq skills utiles et note seulement les faits CRM", () => {
  const settings = buildAgentSettings(config, "cold_prospecting");
  const prompt = settings.agent.think.prompt;
  for (const label of ["SKILL 1 — PRÉPARATION", "SKILL 2 — DÉCOUVERTE", "SKILL 3 — VALEUR MÉTIER", "SKILL 4 — QUALIFICATION", "SKILL 5 — SUIVI CRM"]) {
    assert.ok(prompt.includes(label), "skill absent: " + label);
  }
  assert.match(prompt, /le premier « oui » accepte l'écoute/i);
  assert.match(prompt, /deux questions de découverte utiles/i);
  assert.match(prompt, /appelle add_prospect_note une seule fois/);
  assert.match(prompt, /aucune supposition ou donnée sensible/i);
  assert.match(prompt, /sans forcer la démo/i);
  assert.deepEqual(settings.agent.think.functions.map(fn => fn.name).includes("add_prospect_note"), true);
});
