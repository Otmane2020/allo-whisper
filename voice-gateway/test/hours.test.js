import assert from "node:assert/strict";
import { test } from "node:test";

import { isBusinessOpen } from "../src/hours.js";

const hours = [
  { day: "Lundi", open: true, from: "08:30", to: "19:00" },
  { day: "Mardi", open: true, from: "08:30", to: "19:00" },
  { day: "Mercredi", open: true, from: "08:30", to: "19:00" },
  { day: "Jeudi", open: true, from: "08:30", to: "19:00" },
  { day: "Vendredi", open: true, from: "08:30", to: "18:00" },
  { day: "Samedi", open: true, from: "09:00", to: "13:00" },
  { day: "Dimanche", open: false, from: "09:00", to: "12:00" },
];

test("horaires du standard appliqués en heure de Paris", () => {
  assert.equal(isBusinessOpen(hours, new Date("2026-09-21T07:00:00Z")), true);
  assert.equal(isBusinessOpen(hours, new Date("2026-09-21T18:00:00Z")), false);
  assert.equal(isBusinessOpen(hours, new Date("2026-09-20T10:00:00Z")), false);
});

test("une plage de nuit reste ouverte après minuit", () => {
  const overnight = [
    { day: "Vendredi", open: true, from: "22:00", to: "02:00" },
    { day: "Samedi", open: false, from: "09:00", to: "12:00" },
  ];
  assert.equal(isBusinessOpen(overnight, new Date("2026-09-25T21:00:00Z")), true);
  assert.equal(isBusinessOpen(overnight, new Date("2026-09-25T22:30:00Z")), true);
  assert.equal(isBusinessOpen(overnight, new Date("2026-09-26T01:00:00Z")), false);
});
