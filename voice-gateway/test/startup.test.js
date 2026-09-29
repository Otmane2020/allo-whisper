import assert from "node:assert/strict";
import { test } from "node:test";
import { CallSession, startupMediaPolicy } from "../src/call.js";
import { DeepgramAgentSession } from "../src/deepgram.js";
test("startup does not wait for webhook or hold music, answers after Deepgram readiness", async () => {
  const fetchOriginal = globalThis.fetch, connectOriginal = DeepgramAgentSession.prototype.connect;
  const order = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).includes("/lookup")) return { status: 200, ok: true, json: async()=>({ businessId: "test" }) };
    if (String(url).includes("/config/")) return { ok: true, json: async()=>({ config: { greeting_message: "Bonjour", hold_music: { type: "custom", url: "must-not-fetch" } } }) };
    if (options?.method === "POST") return new Promise(()=>{}); // stalled reporting
    throw Error("Hold music must not be fetched during startup");
  };
  DeepgramAgentSession.prototype.connect = async function() { order.push("ready"); };
  const ari = { createBridge: async()=>({id:"b"}), addToBridge: async()=>{}, externalMedia: async()=>({id:"media"}), request: async(m,p)=>({value:p.includes("PORT")?10000:"127.0.0.1"}), answer: async()=>order.push("answer") };
  const rtp = { reset(){}, pauseOutput(){}, setRemote(){}, resumeOutput(){order.push("resume");}, pushAudio(){}, clearAudio(){} };
  const state = { activeCalls: 0 };
  try {
    const s = new CallSession({ ari, rtp, state, cfg:{alloClientUrl:"http://test",rtp:{host:"127.0.0.1",port:12000}}, channel:{id:"test"}, calledNumber:"test" });
    await s.start(); assert.deepEqual(order,["ready","answer","resume"]); assert.equal(state.activeCalls,1);
  } finally { globalThis.fetch=fetchOriginal; DeepgramAgentSession.prototype.connect=connectOriginal; }
});


test("prospecting bypasses inbound welcome delay, music and routing", () => {
  for (const purpose of ["cold_prospecting", "public_prospecting"]) {
    const policy = startupMediaPolicy(purpose, {
      response_delay_seconds: 10,
      greeting_music: { type: "custom", url: "https://example.test/music.mp3" },
      answer_mode: "overflow",
    });
    assert.deepEqual(policy, {
      delaySeconds: 0,
      prepareGreetingMusic: false,
      allowBusinessRouting: false,
    });
  }

  assert.deepEqual(
    startupMediaPolicy("standard", { response_delay_seconds: 10 }),
    {
      delaySeconds: 10,
      prepareGreetingMusic: true,
      allowBusinessRouting: true,
    },
  );
});

test("self callback bypasses Accueil & attente but keeps the standard purpose", () => {
  const config = {
    response_delay_seconds: 10,
    greeting_music: { type: "custom", url: "https://example.test/music.mp3" },
    answer_mode: "overflow",
  };

  assert.deepEqual(
    startupMediaPolicy("standard", config, "test:callback:123"),
    {
      delaySeconds: 0,
      prepareGreetingMusic: false,
      allowBusinessRouting: false,
    },
  );

  assert.deepEqual(
    startupMediaPolicy("standard", config, "callback:123"),
    {
      delaySeconds: 10,
      prepareGreetingMusic: true,
      allowBusinessRouting: true,
    },
  );
});
