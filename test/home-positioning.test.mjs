import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
const home = read("src/routes/index.tsx");

test("home positions autonomy with permissions, reporting and human exceptions", () => {
  for (const copy of ["Votre IA gère les appels.", "Vous recevez les résultats.", 'id="mission"', "Il répond", "Il agit", "Il rend compte", "selon les intégrations activées et les autorisations", "Un humain valide les demandes sensibles", "ce ne sont pas des données réelles"]) {
    assert.ok(home.includes(copy), copy);
  }
  assert.ok(!home.includes("quand personne ne décroche"));
  assert.ok(!home.includes("testimonials.map"));
  assert.ok(!home.includes('from "@/lib/demo-data"'));
});

test("home canonical is unique and root does not supply another", () => {
  assert.equal((home.match(/rel: "canonical"/g) ?? []).length, 1);
  assert.ok(home.includes('href: "https://alloclient.fr/"'));
  assert.ok(!read("src/routes/__root.tsx").includes('rel: "canonical"'));
  assert.ok(read("src/components/site-header.tsx").includes('href: "/#mission"'));
});

test("llms pricing and limits match the requested public offers", () => {
  const text = read("public/llms.txt");
  for (const copy of ["19,99 €", "39,99 €", "69,99 €", "30 minutes", "aucun appel sortant", "usage normal", "facturée séparément", "sous conditions opérateur"]) assert.ok(text.includes(copy), copy);
  for (const obsolete of ["9,99 € / mois, 30", "29,99 €", "59,99 €", "180 minutes", "450 minutes"]) assert.ok(!text.includes(obsolete), obsolete);
});

test("real telephone demo controls remain wired", () => {
  for (const code of ["useServerFn(requestPublicTestCall)", "useServerFn(getPublicDemoCallStatus)", "onSubmit={startPhoneDemo}", "runPublicDemoCall({", "href={`tel:${inboundNumber}`}" ]) assert.ok(home.includes(code), code);
});