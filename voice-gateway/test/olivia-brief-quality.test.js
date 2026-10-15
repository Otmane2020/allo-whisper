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
