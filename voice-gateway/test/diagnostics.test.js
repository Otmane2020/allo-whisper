import assert from "node:assert/strict";
import { test } from "node:test";
import { startHealthServer } from "../src/health.js";
test("call diagnostics require authentication", async () => {
  const server = startHealthServer({port:0,secret:"test-only",getStatus:()=>({ok:true}),getDiagnostics:()=>({call_id:"test"})});
  await new Promise(r=>server.once("listening",r)); const base=`http://127.0.0.1:${server.address().port}`;
  try {
    assert.equal((await fetch(base+"/diagnostics")).status,401);
    const r=await fetch(base+"/diagnostics",{headers:{Authorization:"Bearer test-only"}});
    assert.equal(r.status,200); assert.equal((await r.json()).last_call.call_id,"test");
  } finally { await new Promise(r=>server.close(r)); }
});
