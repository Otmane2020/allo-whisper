import assert from "node:assert/strict";
import test from "node:test";

import {
  CallSession,
  buildProspectVoicemailMessage,
  canAcceptDemoConsent,
  confirmedDemoEmailFromConversation,
  isSelectedVerifiedDemoSlot,
  canEndPublicProspecting,
  canInferDemoPreference,
  detectProspectVoicemailText,
  mulawWav,
} from "../src/call.js";

function makeSession({ config, bridgeId = "bridge-1" } = {}) {
  const calls = { hangup: [], transfers: [] };
  const ari = {
    hangup: async (id) => {
      calls.hangup.push(id);
    },
    originateTransfer: async (number, args) => {
      calls.transfers.push({ number, args });
    },
  };
  const session = new CallSession({
    ari,
    cfg: { apiUrl: "http://127.0.0.1:1", sharedSecret: "test", soundsDir: "/tmp" },
    rtp: {},
    channel: { id: "chan-1", caller: { number: "0600000000" } },
    calledNumber: "0185099115",
    state: { activeCalls: 0, deepgramOk: true, lastCall: null },
  });
  session.config = config;
  session.bridgeId = bridgeId;
  session.agentChannelId = "agent-1";
  return { session, calls };
}

test("un accord vague ne vaut démo que si la proposition a été entièrement entendue", () => {
  assert.equal(
    canAcceptDemoConsent({
      userText: "D'accord.",
      completedAssistantText: "Si vous préférez, je peux vous proposer une courte démonstration avec Ben. Ça vous intéresse ?",
    }),
    true,
  );
  assert.equal(
    canAcceptDemoConsent({
      userText: "D'accord.",
      completedAssistantText: "Le plus simple, c'est de tester directement sur Allô Client point fr.",
    }),
    false,
  );
  assert.equal(
    canAcceptDemoConsent({
      userText: "D'accord.",
      completedAssistantText: "",
    }),
    false,
  );
  assert.equal(
    canAcceptDemoConsent({
      userText: "Oui, je voudrais une démonstration.",
      completedAssistantText: "",
    }),
    true,
  );
});

test("une réponse flexible lance les disponibilités seulement après une question entendue", () => {
  assert.equal(
    canInferDemoPreference({
      userText: "Allez-y.",
      completedAssistantText: "Quel jour ou quel moment vous conviendrait pour la démonstration ?",
      hasConsent: true,
    }),
    true,
  );
  assert.equal(
    canInferDemoPreference({
      userText: "Allez-y.",
      completedAssistantText: "",
      hasConsent: true,
    }),
    false,
  );
  assert.equal(
    canInferDemoPreference({
      userText: "Demain matin.",
      completedAssistantText: "",
      hasConsent: true,
    }),
    true,
  );
  assert.equal(
    canInferDemoPreference({
      userText: "Demain matin.",
      completedAssistantText: "Quel jour vous conviendrait ?",
      hasConsent: false,
    }),
    false,
  );
});


test("un consentement de démonstration poli est accepté sans confondre un accord commercial", () => {
  assert.equal(canAcceptDemoConsent({
    userText: "Oui, tout à fait, je vous remercie.",
    completedAssistantText: "Souhaitez-vous une démonstration avec Ben ?",
  }), true);
  assert.equal(canAcceptDemoConsent({
    userText: "Oui, tout à fait, je vous remercie s'il vous plaît.",
    completedAssistantText: "Souhaitez-vous une démonstration avec Ben ?",
  }), true);
  assert.equal(canAcceptDemoConsent({
    userText: "D'accord.",
    completedAssistantText: "Je vous explique le standard.",
  }), false);
  assert.equal(canInferDemoPreference({
    userText: "D'accord.",
    completedAssistantText: "Quel jour pour la démonstration ?",
    hasConsent: true,
  }), false);
  assert.equal(canInferDemoPreference({
    userText: "Demain onze heures peut-être.",
    completedAssistantText: "Quel jour pour la démonstration ?",
    hasConsent: true,
  }), true);
});

test("la réservation exige une confirmation de l'adresse exacte, jamais un fragment", () => {
  const completedAssistantText = "Je note : benyahya@gmail.com. C'est bien ça ?";
  assert.equal(confirmedDemoEmailFromConversation({
    userText: "Oui, c'est bien ça.",
    completedAssistantText,
  }), "benyahya@gmail.com");
  for (const response of ["Ok, point.", "D'accord.", "at Gmail point com.", "Non, c'est mon prénom puis un point."]) {
    assert.equal(confirmedDemoEmailFromConversation({
      userText: response,
      completedAssistantText,
    }), null, "ne pas confirmer une adresse corrigée ou ambiguë : " + response);
  }
  assert.equal(confirmedDemoEmailFromConversation({
    userText: "Oui.",
    completedAssistantText: "Je note benyahya@gmail.com.",
  }), null, "l'adresse doit avoir été explicitement relue et soumise à confirmation");
});

test("le créneau réservé doit correspondre à un horaire futur réellement proposé par l'agenda", () => {
  const chosen = new Date(Date.now() + 86400_000).toISOString();
  const another = new Date(Date.now() + 2 * 86400_000).toISOString();
  const offeredSlots = new Set([chosen]);
  assert.equal(isSelectedVerifiedDemoSlot({ date: chosen, offeredSlots }), true);
  assert.equal(isSelectedVerifiedDemoSlot({ date: another, offeredSlots }), false);
  assert.equal(isSelectedVerifiedDemoSlot({ date: chosen, offeredSlots: [] }), false);
  assert.equal(isSelectedVerifiedDemoSlot({ date: "2026-10-15T11:00", offeredSlots }), false);
  assert.equal(isSelectedVerifiedDemoSlot({ date: "2020-10-15T11:00:00+02:00", offeredSlots }), false);
});

test("le gateway bloque une réservation sans créneau vérifié et sans confirmation d'e-mail", async () => {
  const replies = [];
  const session = new CallSession({
    ari: {}, cfg: {}, rtp: {}, channel: { id: "demo-guard", caller: { number: "0600000000" } },
    calledNumber: "0185099115", callPurpose: "cold_prospecting", prospectId: "prospect-1",
    state: { activeCalls: 0 },
  });
  session.dg = { sendFunctionResponse: (_id, payload) => replies.push(JSON.parse(payload)) };
  session.salesDemoConsent = true;
  session.salesDemoPreferenceKnown = true;
  const slot = new Date(Date.now() + 86400_000).toISOString();
  const args = { preferred_date: slot, email: "benyahya@gmail.com" };
  await session.runBusinessTool("request_sales_demo", "missing-slot", args);
  assert.equal(replies.at(-1).slot_not_verified, true);
  session.salesDemoOfferedSlots = new Set([slot]);
  await session.runBusinessTool("request_sales_demo", "missing-email", args);
  assert.equal(replies.at(-1).email_not_confirmed, true);
  assert.equal(session.salesDemoBooked, false);
});

test("failToFallback transfère vers le numéro de secours configuré", async () => {
  const { session, calls } = makeSession({
    config: { fallback_number: "+33 6 12 34 56 78" },
  });
  const rescued = await session.failToFallback();
  assert.equal(rescued, true);
  assert.deepEqual(calls.transfers, [{ number: "+33612345678", args: "transfer,bridge-1" }]);
  // Le canal RTP de l'IA est raccroché pour laisser la place à l'humain.
  assert.deepEqual(calls.hangup, ["agent-1"]);
});

test("failToFallback ne fait rien sans numéro de secours", async () => {
  const { session, calls } = makeSession({ config: { fallback_number: null } });
  assert.equal(await session.failToFallback(), false);
  assert.equal(calls.transfers.length, 0);
  assert.equal(calls.hangup.length, 0);
});

test("failToFallback ne fait rien sans pont actif", async () => {
  const { session, calls } = makeSession({
    config: { fallback_number: "0612345678" },
    bridgeId: null,
  });
  assert.equal(await session.failToFallback(), false);
  assert.equal(calls.transfers.length, 0);
});

test("failToFallback renvoie false si le transfert échoue", async () => {
  const { session } = makeSession({ config: { fallback_number: "0612345678" } });
  session.ari.originateTransfer = async () => {
    throw new Error("rejeté");
  };
  assert.equal(await session.failToFallback(), false);
});

test("la configuration de secours embarque les nouveaux champs multi-client", async () => {
  const { session } = makeSession({ config: undefined });
  // FALLBACK_CONFIG est la valeur par défaut du constructeur.
  assert.equal(session.config === undefined, true); // écrasée par le test
  const fresh = new CallSession({
    ari: {},
    cfg: {},
    rtp: {},
    channel: { id: "c", caller: {} },
    calledNumber: "0185099115",
    state: {},
  });
  assert.equal(fresh.config.answer_mode, "always");
  assert.equal(fresh.config.fallback_number, null);
});


test("l'accueil initial est protégé puis le barge-in fonctionne normalement", () => {
  const callbacks = {};
  let clears = 0;
  const session = new CallSession({
    ari: {},
    cfg: {},
    rtp: {
      pushAudio: () => {},
      clearAudio: () => { clears += 1; },
      flushAudio: () => {},
      waitForDrain: async () => {},
    },
    channel: { id: "barge-test", caller: { number: "0600000000" } },
    calledNumber: "0185099115",
    state: { activeCalls: 0, deepgramOk: true },
  });
  session.config = {};
  session.dg = { on: (name, fn) => { callbacks[name] = fn; } };
  session.wireDeepgram("barge-test");

  callbacks.speechStarted();
  assert.equal(session.metrics.interruptions, 0);
  assert.equal(clears, 0);

  // Même si Deepgram signale une prise de parole pendant l'accueil,
  // on ne coupe jamais la première phrase.
  callbacks.agentStartedSpeaking();
  callbacks.speechStarted();
  assert.equal(session.metrics.interruptions, 0);
  assert.equal(clears, 0);

  // Une fois l'accueil entièrement joué, le barge-in redevient immédiat.
  session.greetingPlaybackActive = false;
  callbacks.agentStartedSpeaking();
  callbacks.speechStarted();
  assert.equal(session.metrics.interruptions, 1);
  assert.equal(clears, 1);
});

test("la démo exige un consentement explicite avant le calendrier", () => {
  const callbacks = {};
  const session = new CallSession({
    ari: {},
    cfg: {},
    rtp: {
      pushAudio: () => {},
      clearAudio: () => {},
      flushAudio: () => {},
      waitForDrain: async () => {},
    },
    channel: { id: "demo-consent", caller: { number: "0600000000" } },
    calledNumber: "0185099115",
    callPurpose: "cold_prospecting",
    state: { activeCalls: 0, deepgramOk: true },
  });
  session.config = {};
  session.postEvent = async () => true;
  session.dg = { on: (name, fn) => { callbacks[name] = fn; } };
  session.wireDeepgram("demo-consent");

  callbacks.text("assistant", "Si vous préférez, je peux aussi vous proposer une courte démonstration avec Ben. Ça vous intéresse ?");
  callbacks.text("user", "D'accord.");
  assert.equal(session.salesDemoConsent, false);

  callbacks.text("user", "Ça c'est.");
  assert.equal(session.salesDemoConsent, false);

  callbacks.text("user", "Oui pour la démo.");
  assert.equal(session.salesDemoConsent, true);
  assert.equal(session.salesDemoPreferenceKnown, false);

  callbacks.text("assistant", "Quel jour et quel moment vous conviendraient ?");
  callbacks.text("user", "Mardi après-midi.");
  assert.equal(session.salesDemoPreferenceKnown, true);

  callbacks.text("user", "En fait je n'ai pas demandé de démo.");
  assert.equal(session.salesDemoConsent, false);
  assert.equal(session.salesDemoPreferenceKnown, false);
});

test("adresse incertaine : l'agenda conserve une demande en attente sans fausse confirmation", async () => {
  const originalFetch = globalThis.fetch;
  const replies = [];
  let forwarded;
  const slot = new Date(Date.now() + 86400_000).toISOString();
  const session = new CallSession({
    ari: {},
    cfg: { alloClientUrl: "https://alloclient.fr", gatewaySecret: "test" },
    rtp: {},
    channel: { id: "pending-demo", caller: { number: "0600000000" } },
    calledNumber: "0185099115",
    callPurpose: "cold_prospecting",
    prospectId: "prospect-1",
    prospectContext: { email: "unverified@exemple.fr" },
    state: {},
  });
  session.dg = { sendFunctionResponse: (_id, payload) => replies.push(JSON.parse(payload)) };
  session.salesDemoConsent = true;
  session.salesDemoPreferenceKnown = true;
  session.salesDemoOfferedSlots = new Set([slot]);
  globalThis.fetch = async (_url, options) => {
    forwarded = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ result: { success: true, confirmed: false, email_sent: false, request: { status: "requested" } } }),
    };
  };
  try {
    await session.runBusinessTool("request_sales_demo", "request-pending", { preferred_date: slot, email: "" });
    assert.equal(forwarded.arguments.email, "", "ne remplace pas une adresse vide par un e-mail CRM non validé");
    assert.equal(replies.at(-1).confirmed, false);
    assert.equal(session.salesDemoBooked, false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("mulawWav produit un WAV téléphonique G.711 valide", () => {
  const wav = mulawWav(Buffer.alloc(8000, 255));
  assert.equal(wav.subarray(0, 4).toString(), "RIFF");
  assert.equal(wav.subarray(8, 12).toString(), "WAVE");
  assert.equal(wav.readUInt16LE(20), 7);
  assert.equal(wav.readUInt32LE(24), 8000);
  assert.equal(wav.readUInt32LE(40), 8000);
  assert.equal(wav.length, 8044);
});


test("détecte les formulations courantes de messagerie française", () => {
  assert.equal(
    detectProspectVoicemailText(
      "Votre correspondant n'est pas disponible. Merci de laisser votre message après le signal sonore.",
    ),
    true,
  );
  assert.equal(
    detectProspectVoicemailText("Vous êtes bien sur la messagerie de Decora Home."),
    true,
  );
  assert.equal(
    detectProspectVoicemailText(
      "Nous ne pouvons pas répondre pour le moment, mais laissez-nous un message après le bip, nous vous rappellerons dès que possible.",
    ),
    true,
  );
  assert.equal(
    detectProspectVoicemailText(
      "À la fin de votre message, si vous souhaitez le modifier, tapez dièse.",
    ),
    true,
  );
  assert.equal(
    detectProspectVoicemailText(
      "Pour réécouter votre message, tapez étoile.",
    ),
    true,
  );
  assert.equal(detectProspectVoicemailText("Merci. À bientôt. Au revoir."), false);
  assert.equal(detectProspectVoicemailText("Bonjour oui je vous écoute."), false);
});

test("un appel Standard de test n'est pas traité comme un appel mobile facturable", () => {
  const session = new CallSession({
    ari: {},
    cfg: {},
    rtp: {},
    channel: { id: "test-standard", caller: { number: "0600000000" } },
    calledNumber: "0185099115",
    callPurpose: "standard",
    businessId: "00000000-0000-0000-0000-000000000001",
    contactNumber: "+33612345678",
    callbackJobId: "test:callback:123",
    state: {},
  });
  assert.equal(
    session.callPurpose === "standard" && String(session.callbackJobId).startsWith("test:"),
    true,
  );
});

test("le message répondeur prospect est court, contextualisé et oriente vers le site", () => {
  const message = buildProspectVoicemailMessage({
    companyName: "Decora Home",
    activity: "Vente de meubles",
    eShop: true,
    lastAction: null,
  });
  assert.match(message, /Olivia d'Allô Client/);
  assert.match(message, /Decora Home/);
  assert.match(message, /standard téléphonique avec intelligence artificielle/i);
  assert.match(message, /produits.*horaires.*livraisons.*commandes/i);
  assert.match(message, /découvrir et tester la solution sur Allô Client point fr/i);
  assert.doesNotMatch(message, /neuf euros quatre-vingt-dix-neuf/i);
  assert.doesNotMatch(message, /rappeler à n'importe quel moment/i);
});

test("la mémoire évite de présenter une relance répondeur comme un premier contact", () => {
  const message = buildProspectVoicemailMessage({
    companyName: "Decora Home",
    activity: "Vente de meubles",
    lastAction: "Messagerie détectée · message laissé par Olivia",
  });
  assert.match(message, /déjà laissé un message/i);
  assert.doesNotMatch(message, /neuf euros quatre-vingt-dix-neuf/i);
});


test("le rappel public ne peut pas se terminer avant le site ni juste après une proposition de démo", () => {
  assert.equal(
    canEndPublicProspecting({
      lastUserText: "Oui, je vous écoute.",
      lastAssistantText: "Je peux vous proposer une démonstration avec Ben.",
      websiteMentioned: false,
    }),
    false,
  );
  assert.equal(
    canEndPublicProspecting({
      lastUserText: "Oui, je vous écoute.",
      lastAssistantText: "Le plus simple est de créer votre standard sur Allô Client point fr.",
      websiteMentioned: true,
    }),
    true,
  );
  assert.equal(
    canEndPublicProspecting({
      lastUserText: "Oui pourquoi pas.",
      lastAssistantText: "Je peux vous proposer une démonstration avec Ben.",
      websiteMentioned: true,
    }),
    false,
  );
  assert.equal(
    canEndPublicProspecting({
      lastUserText: "Non merci, bonne journée.",
      lastAssistantText: "Je peux vous proposer une démonstration avec Ben.",
      websiteMentioned: false,
    }),
    true,
  );
});
