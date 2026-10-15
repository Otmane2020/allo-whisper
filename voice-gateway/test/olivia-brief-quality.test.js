import test from "node:test";
import assert from "node:assert/strict";
import { enforceOliviaPositioning, hasWeakOliviaPositioning } from "../../src/lib/olivia-brief-quality.ts";

function sample(overrides = {}) {
  return {
    phone_pitch: "Allô Client répond aux appels, traite les demandes éligibles et réalise les actions disponibles. Comment traitez-vous les demandes reçues ?",
    argument_1: "Allô Client traite les demandes éligibles et réalise les actions autorisées.",
    argument_2: "",
    likely_objection: "Nous avons déjà une équipe au service client.",
    objection_response: "L'IA traite les demandes éligibles et exécute les actions configurées jusqu'au résultat.",
    followup_sms: "",
    email_subject: "",
    email_body: "",
    ...overrides,
  };
}

test("Préparer l'appel IA élimine le discours en complément / sans remplacer", () => {
  const original = sample({
    argument_1: "Allô Client peut prendre les demandes autorisées et les consigner dans un compte rendu, sans remplacer votre équipe.",
    objection_response: "C'est bien noté ; Allô Client peut justement intervenir en complément, sans remplacer votre équipe.",
  });
  const corrected = enforceOliviaPositioning(original, "e-commerce");
  assert.equal(hasWeakOliviaPositioning(original.argument_1), true);
  assert.equal(hasWeakOliviaPositioning(original.objection_response), true);
  assert.equal(original.argument_1.includes("sans remplacer"), true, "l'original ne doit pas être modifié");
  assert.doesNotMatch(corrected.argument_1, /en complément|sans remplacer|consigner les demandes/i);
  assert.doesNotMatch(corrected.objection_response, /en complément|sans remplacer/i);
  assert.match(corrected.argument_1, /intégrations activées|outils connectés/);
  assert.match(corrected.objection_response, /réalise les actions|traite directement/);
  assert.match(corrected.objection_response, /exceptions/);
});

test("La découverte s'adapte aux quatre métiers sans question standard imposée", () => {
  const cases = [
    ["restaurant", /demandes de renseignements/],
    ["bar", /Quelles demandes/],
    ["services numériques", /nouveaux projets/],
    ["e-commerce", /suivi de commande/],
  ];
  for (const [sector, expected] of cases) {
    const corrected = enforceOliviaPositioning(sample({
      phone_pitch: "Allô Client peut intervenir en complément de l'équipe. Aujourd'hui, vous avez déjà un standard téléphonique qui répond à vos appels clients ?",
    }), sector);
    assert.match(corrected.phone_pitch, expected);
    assert.doesNotMatch(corrected.phone_pitch, /vous avez déjà un standard téléphonique|en complément/);
    assert.match(corrected.phone_pitch, /autonome/);
  }
});

test("Le modèle ne peut pas réduire la valeur à prendre et consigner une demande", () => {
  const corrected = enforceOliviaPositioning(sample({
    argument_1: "Allô Client peut prendre les demandes des clients et les consigner dans un compte rendu.",
  }), "e-commerce");
  assert.match(corrected.argument_1, /répondre directement|exécuter les actions/);
  assert.doesNotMatch(corrected.argument_1, /les consigner/);
});

test("Un brief correct est préservé tel quel", () => {
  const draft = sample({
    likely_objection: "Le volume d'appels est faible.",
    objection_response: "D'accord, si le volume est limité nous n'avons aucune raison de forcer une démonstration.",
  });
  assert.deepEqual(enforceOliviaPositioning(draft, "autre activité"), draft);
});

test("Les SMS et e-mails de suivi ne réintroduisent pas le positionnement erroné", () => {
  const corrected = enforceOliviaPositioning(sample({
    followup_sms: "Allô Client en complément de votre équipe.",
    email_body: "Allô Client vous aide sans remplacer votre équipe.",
  }), "bar");
  assert.doesNotMatch(corrected.followup_sms, /en complément/i);
  assert.doesNotMatch(corrected.email_body, /sans remplacer/i);
  assert.match(corrected.email_body, /actions autorisées/);
});

test("Sweet Deco : la réponse qui ne remplace pas l'équipe est rejetée", () => {
  const old = sample({
    phone_pitch: "Sweet Deco est grossiste en mobilier. Comment gérez-vous vos appels SAV ?",
    argument_1: "Si le prospect parle de commandes en gros, Allô Client répond et traite les demandes, sans remplacer l'équipe.",
    argument_2: "Consigner la demande pour un rappel par l'équipe.",
    likely_objection: "Nous avons déjà quelqu'un qui répond au téléphone.",
    objection_response: "Allô Client ne remplace pas cette personne : il prend les demandes quand elle est en ligne ou indisponible, avec un compte rendu.",
  });
  const corrected = enforceOliviaPositioning(old, "e-commerce");
  assert.doesNotMatch(corrected.argument_1, /sans remplacer/);
  assert.doesNotMatch(corrected.argument_2, /rappel par l'équipe/);
  assert.doesNotMatch(corrected.objection_response, /ne remplace|indisponible/);
  assert.match(corrected.objection_response, /réalise les actions disponibles/);
  assert.match(corrected.phone_pitch, /Sweet Deco/);
});

test("L'ancien pitch de secours quand l'équipe est en boutique ne devient pas une promesse", () => {
  const old = sample({
    argument_1: "Quand l'équipe est en boutique avec un client ou fermée, l'appel est perdu.",
    objection_response: "L'IA ne remplace personne : elle répond seulement quand vous ne pouvez pas décrocher.",
  });
  const corrected = enforceOliviaPositioning(old, "autre activité");
  assert.doesNotMatch(corrected.argument_1, /Quand l'équipe est en boutique/);
  assert.doesNotMatch(corrected.objection_response, /ne remplace personne/);
  assert.match(corrected.argument_1, /répond aux demandes courantes/);
});
