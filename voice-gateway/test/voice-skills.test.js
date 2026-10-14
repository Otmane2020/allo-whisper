import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  VOICE_SKILLS,
  getVoiceSkillsForPurpose,
  buildVoiceSkillsPrompt,
  loadVoiceSkills,
  SKILL_PURPOSES,
} from "../src/voice-skills.js";
import { buildAgentSettings } from "../src/agent-settings.js";

test("Skills GitHub versionnés et activés automatiquement (7 skills)", () => {
  assert.equal(VOICE_SKILLS.length, 7);
  assert.ok(VOICE_SKILLS.some(s => s.id === "voice-natural-turns"));
  assert.ok(VOICE_SKILLS.some(s => s.id === "cold-discovery"));
  assert.ok(VOICE_SKILLS.every(s => s.instructions.length > 0 && !s.instructions.includes("DEEPGRAM_SKILL_START")));
  assert.equal(VOICE_SKILLS.some(s => s.id === "olivia-cold-calling"), false);
  assert.deepEqual([...SKILL_PURPOSES], ["cold_prospecting", "public_prospecting", "standard", "onboarding_courtesy"]);
});

test("Chaque contexte Deepgram reçoit ses skills et aucun skill d'un autre métier", () => {
  for (const purpose of SKILL_PURPOSES) {
    const prompt = buildAgentSettings({}, purpose).agent.think.prompt;
    const scoped = getVoiceSkillsForPurpose(purpose);
    assert.ok(scoped.length >= 2, `skills absents pour ${purpose}`);
    assert.match(prompt, /COMPÉTENCES VOCALES ACTIVES/);
    assert.match(prompt, /\[voice-natural-turns\]/);
    for (const skill of scoped) assert.ok(prompt.includes(`[${skill.id}]`), `absent: ${purpose} / ${skill.id}`);
  }
  const cold = buildVoiceSkillsPrompt("cold_prospecting");
  const publicPrompt = buildVoiceSkillsPrompt("public_prospecting");
  const standard = buildVoiceSkillsPrompt("standard");
  const welcome = buildVoiceSkillsPrompt("onboarding_courtesy");
  assert.match(cold, /\[cold-discovery\]/);
  assert.match(cold, /\[cold-crm-learning\]/);
  assert.doesNotMatch(cold, /\[standard-customer-resolution\]|\[public-qualified-demo\]/);
  assert.match(publicPrompt, /\[public-qualified-demo\]/);
  assert.doesNotMatch(publicPrompt, /\[cold-discovery\]|\[cold-crm-learning\]|\[standard-customer-resolution\]/);
  assert.match(standard, /\[standard-customer-resolution\]/);
  assert.doesNotMatch(standard, /\[cold-discovery\]|\[objection-response\]|\[cold-crm-learning\]/);
  assert.match(welcome, /\[onboarding-guidance\]/);
  assert.doesNotMatch(welcome, /\[cold-discovery\]|\[public-qualified-demo\]/);
});

test("Un skill ne change jamais les outils autorisés", () => {
  const standard = buildAgentSettings({}, "standard");
  const publicAgent = buildAgentSettings({}, "public_prospecting");
  const cold = buildAgentSettings({}, "cold_prospecting");
  assert.equal(standard.agent.think.functions.some(t => t.name === "request_sales_demo"), false);
  assert.equal(publicAgent.agent.think.functions.some(t => t.name === "add_prospect_note"), false);
  assert.equal(cold.agent.think.functions.some(t => t.name === "add_prospect_note"), true);
  assert.equal(buildVoiceSkillsPrompt("unknown"), "");
});

function fixtureSkill({ purposes = "cold_prospecting", enabled = "true", body = "Réagis uniquement aux demandes confirmées.", priority = "20", suffix = "" } = {}) {
  const dir = mkdtempSync(join(tmpdir(), "alloclient-voice-skills-"));
  const leaf = join(dir, "test-skill");
  mkdirSync(leaf);
  writeFileSync(join(leaf, "SKILL.md"),
    `---\nname: test-skill\npurposes: ${purposes}\nenabled: ${enabled}\npriority: ${priority}\n---\n\n<!-- DEEPGRAM_SKILL_START -->\n${body}\n<!-- DEEPGRAM_SKILL_END -->\n${suffix}`,
  );
  return { dir, leaf };
}

test("Le catalogue sait charger un nouveau SKILL.md sans changement de code", () => {
  const fixture = fixtureSkill();
  try {
    const lib = loadVoiceSkills(fixture.dir);
    assert.equal(lib.length, 1);
    assert.match(buildVoiceSkillsPrompt("cold_prospecting", lib), /Réagis uniquement aux demandes confirmées/);
    assert.equal(buildVoiceSkillsPrompt("standard", lib), "");
  } finally { rmSync(fixture.dir, { recursive: true, force: true }); }
});

test("Le loader refuse les compétences non ciblées, les blocs absents et les prompts énormes", () => {
  for (const opts of [
    { purposes: "standard, unknown" },
    { enabled: "perhaps" },
    { body: "x".repeat(1500) },
    { body: "A", suffix: "<!-- DEEPGRAM_SKILL_START -->" },
    { priority: "-1" },
  ]) {
    const fixture = fixtureSkill(opts);
    try { assert.throws(() => loadVoiceSkills(fixture.dir), /invalide/); }
    finally { rmSync(fixture.dir, { recursive: true, force: true }); }
  }
});
