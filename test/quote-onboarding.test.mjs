import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const onboarding = read("../src/routes/onboarding.tsx");
const service = read("../src/lib/quote.functions.ts");
const migration = read("../supabase/migrations/20261102143000_custom_quotes.sql");
const prospectionMigration = read("../supabase/migrations/20261102144500_prospection_quotes.sql");
const landing = read("../src/components/landing/pricing.tsx");
const greeting = read("../src/lib/onboarding.functions.ts");
const prospection = read("../src/routes/prospection.tsx");
const subscription = read("../src/routes/dashboard.abonnement.tsx");
const voice = read("../voice-gateway/skills/olivia-cold-calling/SKILL.md");

test("Onboarding : trois étapes, demande de devis sans paiement ni tarifs publics", () => {
  assert.match(onboarding, /"boutique" \| "analyse" \| "lea" \| "devis" \| "envoye"/);
  assert.match(onboarding, /submitOnboardingQuote/);
  assert.doesNotMatch(onboarding, /EmbeddedCheckout|createCheckoutSession|formatEuro|item\.monthly|item\.yearly|\/ mois/);
  assert.match(onboarding, /Demander mon devis/);
});

test("Devis : sécurité, conservation RLS, accès admin uniquement, aucun montant dans les formulaires", () => {
  assert.match(service, /requireSupabaseAuth/);
  assert.match(service, /requireSuperAdmin/);
  assert.match(service, /from\("onboarding_quote_requests"\)\.upsert/);
  assert.match(service, /from\("prospection_quote_requests"\)\.upsert/);
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all .* from anon, authenticated/);
  assert.match(prospectionMigration, /enable row level security/);
  assert.match(prospectionMigration, /revoke all .* from anon, authenticated/);
  assert.doesNotMatch(service, /createCheckoutSession/);
});

test("Commercial : aucune grille ni prix d'appel public", () => {
  assert.doesNotMatch(landing, /9,99|19,99|39,99|69,99|item\.monthly|€\/mois/);
  assert.doesNotMatch(prospection, /p\.price|99\s?€|199\s?€|399\s?€/);
  assert.doesNotMatch(subscription, /formatEuro|plan\.monthly|plan\.yearly/);
  assert.doesNotMatch(voice, /9,99/);
});

test("Transparence : la conseillère est nommée et l'appelant est informé de l'IA", () => {
  assert.match(greeting, /votre conseillère du service client/);
  assert.match(greeting, /Vous échangez avec un assistant utilisant l'intelligence artificielle/);
  assert.doesNotMatch(greeting, /votre assistante virtuelle/);
});
