import assert from "node:assert/strict";
import { test } from "node:test";

import { callbackJobsUrl, configUrl, eventsUrl, lookupUrl } from "../src/alloclient.js";

const base = "https://allo-whisper.lovable.app";

test("lookupUrl encode le numéro appelé", () => {
  assert.equal(
    lookupUrl(base, "+33 1 85 09 91 15"),
    `${base}/api/public/telephony/lookup?to=%2B33%201%2085%2009%2091%2015`,
  );
});

test("configUrl pointe vers la configuration téléphonique", () => {
  assert.equal(configUrl(base, "biz-1"), `${base}/api/telephony/config/biz-1`);
});

test("eventsUrl pointe vers le webhook d'événements", () => {
  assert.equal(eventsUrl(base), `${base}/api/public/voice-events`);
});

test("callbackJobsUrl pointe vers la file de rappels sécurisée", () => {
  assert.equal(
    callbackJobsUrl(base),
    `${base}/api/public/telephony/callback-jobs`,
  );
});
