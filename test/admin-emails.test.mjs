import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const route = read("../src/routes/api/public/resend-webhook.ts");
const admin = read("../src/lib/admin-emails.functions.ts");
const ui = read("../src/routes/superadmin.emails.tsx");
const migration = read("../supabase/migrations/20261102134600_admin_email_mailbox.sql");

test("Webhook : signature valide avant tout accès DB, récupération du corps et stockage idempotent", () => {
  assert.ok(route.indexOf("verifyResendWebhook(") < route.indexOf('import("@/integrations/supabase/client.server")'));
  assert.match(route, /emails\/receiving\//);
  assert.match(route, /from\("admin_emails"\)\.upsert\(/);
  assert.match(route, /onConflict: "provider_email_id", ignoreDuplicates: true/);
  assert.match(route, /notification_sent_at/);
  assert.match(route, /idempotencyKey: "resend-inbound-" \+ data.email_id/);
  assert.match(route, /status: 503/);
});

test("Admin emails : fonctions serveur protégées et stockage uniquement sur le serveur", () => {
  assert.equal((admin.match(/\.middleware\(\[requireSuperAdmin\]\)/g) || []).length, 4);
  assert.match(admin, /RESEND_FROM_EMAIL/);
  assert.match(admin, /clientRequestId: z.string\(\)\.uuid\(\)/);
  assert.match(admin, /escapeHtml\(data.body\)/);
  assert.match(admin, /onConflict: "idempotency_key"/);
  assert.match(ui, /createFileRoute\("\/superadmin\/emails"\)/);
  assert.match(ui, /listAdminEmails/);
  assert.match(ui, /sendAdminEmail/);
  assert.doesNotMatch(ui, /RESEND_API_KEY/);
});

test("Données emails : RLS sans policies clients et index de déduplication", () => {
  assert.match(migration, /enable row level security/);
  assert.match(migration, /revoke all on table public.admin_emails from anon, authenticated/);
  assert.match(migration, /provider_email_id text unique/);
  assert.match(migration, /idempotency_key text unique/);
});
