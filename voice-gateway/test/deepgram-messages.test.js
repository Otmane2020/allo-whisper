import assert from "node:assert/strict";
import { test } from "node:test";
import { DeepgramAgentSession } from "../src/deepgram.js";
function session() {
  const dg = new DeepgramAgentSession({ apiKey: "fake", settings: {} }), sent = [];
  dg.ws = { readyState: 1, send: s => sent.push(JSON.parse(s)) };
  return { dg, sent };
}
test("function response uses id, name and content, not output", () => {
  const { dg, sent } = session(); dg.functionNames.set("test-id", { name: "end_call" });
  assert.equal(dg.sendFunctionResponse("test-id", "ok"), true);
  assert.deepEqual(sent[0], { type: "FunctionCallResponse", id: "test-id", name: "end_call", content: "ok" });
  assert.equal(dg.sendFunctionResponse("test-id", "ok"), false); assert.equal(sent.length, 1);
});
test("injected agent message uses content, not message", () => {
  const { dg, sent } = session(); dg.injectAgentMessage("Un instant.");
  assert.deepEqual(sent[0], { type: "InjectAgentMessage", content: "Un instant." });
});
