import { performance } from "node:perf_hooks";
import { appendFile, mkdir, stat, rename } from "node:fs/promises";
import { dirname } from "node:path";
export class CallMetrics {
  constructor(callId, now = () => performance.now()) {
    this.callId = callId; this.now = now; this.started = now();
    this.marks = {}; this.reports = []; this.interruptions = 0;
  }
  mark(name) { this.marks[name] ??= Math.round(this.now() - this.started); }
  latency(report) {
    const values = {};
    for (const key of ["stt_latency", "ttt_token_latency", "ttt_text_latency", "ttt_tool_latency", "ttt_thinking_latency", "tts_latency", "total_latency"])
      if (Number.isFinite(report[key]) && report[key] >= 0) values[key.replace("_latency", "_ms")] = Math.round(report[key] * 1000);
    if (Object.keys(values).length) { this.reports.push(values); if (this.reports.length > 200) this.reports.shift(); }
  }
  snapshot(reason, audio = {}) {
    const totals = this.reports.map(x => x.total_ms).filter(Number.isFinite).sort((a,b) => a-b);
    const avg = totals.length ? Math.round(totals.reduce((a,b)=>a+b,0)/totals.length) : null;
    return { call_id: this.callId, at: new Date().toISOString(), reason, startup_ms: { ...this.marks }, interruptions: this.interruptions,
      response_avg_ms: avg, response_p95_ms: totals.length ? totals[Math.ceil(totals.length * .95)-1] : null,
      turns: this.reports.map(x=>({...x})), audio: { ...audio } };
  }
}
let writes = Promise.resolve();
export function persistMetrics(record, file = "/sounds/diagnostics/calls.jsonl") {
  const task = writes.then(async () => {
    await mkdir(dirname(file), { recursive: true, mode: 0o700 });
    const size = await stat(file).then(x=>x.size).catch(()=>0);
    if (size > 5_000_000) await rename(file, file + ".previous");
    await appendFile(file, JSON.stringify(record) + "\n", { mode: 0o600 });
  });
  writes = task.catch(()=>{}); return task;
}
