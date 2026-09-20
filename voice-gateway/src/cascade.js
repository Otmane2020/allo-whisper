import { EventEmitter } from "node:events";
import WebSocket from "ws";
import { complete, vocalText, LOCAL_REPLY } from "./openrouter.js";

// Same event surface as the existing Voice Agent, preserving RTP and ARI lifecycle.
export class CascadeSession extends EventEmitter {
  constructor({
    cfg,
    settings,
    businessId,
    callId,
    tools = [],
    executeTool,
    wsFactory = (url, options) => new WebSocket(url, options),
    fetcher = fetch,
  }) {
    super();
    Object.assign(this, {
      cfg,
      settings,
      businessId,
      callId,
      tools,
      executeTool,
      wsFactory,
      fetcher,
    });
    this.parts = [];
    this.history = [];
    this.generation = 0;
    this.closed = false;
    this.functionWaiters = new Map();
    this.ttsReady = null;
    this.ttsWaiter = null;
    this.ttsGeneration = null;
    // EventEmitter error must not become an unhandled exception before the caller wires it.
    this.on("error", () => {});
  }
  async connect() {
    const query = new URLSearchParams({
      model: this.cfg.deepgramSttModel || "nova-3",
      language: this.cfg.deepgramLanguage || "fr",
      encoding: "mulaw",
      sample_rate: "8000",
      channels: "1",
      interim_results: "true",
      vad_events: "true",
      endpointing: "300",
      utterance_end_ms: "1000",
    });
    this.stt = this.wsFactory(`wss://api.deepgram.com/v1/listen?${query}`, {
      headers: { Authorization: `Token ${this.cfg.deepgramApiKey}` },
    });
    this.stt.on("message", (data, binary) => {
      if (!binary) {
        try {
          this.transcript(JSON.parse(data.toString()));
        } catch {
          this.emit("error", new Error("Réponse STT invalide"));
        }
      }
    });
    this.stt.on("error", () => this.emit("error", new Error("Connexion STT échouée")));
    this.stt.on("close", () => {
      if (!this.closed) this.emit("close");
    });
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.stt.terminate();
        reject(new Error("STT : délai de connexion dépassé"));
      }, 8000);
      this.stt.once("open", () => {
        clearTimeout(timer);
        resolve();
      });
      this.stt.once("error", () => {
        clearTimeout(timer);
        reject(new Error("STT inaccessible"));
      });
      this.stt.once("close", () => {
        clearTimeout(timer);
        reject(new Error("STT fermé avant ouverture"));
      });
    });
    this.cfg.onServiceStatus?.("deepgram", true);
    this.keepAlive = setInterval(() => {
      if (this.stt.readyState === WebSocket.OPEN)
        this.stt.send(JSON.stringify({ type: "KeepAlive" }));
    }, 8000);
    // Defer greeting until connect resolves, so ARI can answer and release the output gate.
    this.greetingTimer = setTimeout(() => {
      void this.speak(this.settings.agent.greeting, this.generation).catch(() => {
        this.emit("error", new Error("Accueil TTS échoué"));
        this.emit("close");
      });
    }, 0);
  }
  sendAudio(audio) {
    if (this.stt?.readyState === WebSocket.OPEN) this.stt.send(audio);
  }
  transcript(message) {
    if (message.type === "SpeechStarted") {
      this.interrupt();
      return;
    }
    if (message.type === "UtteranceEnd") {
      this.finishUtterance();
      return;
    }
    if (message.type !== "Results") return;
    const text = message.channel?.alternatives?.[0]?.transcript?.trim();
    if (text && !message.is_final) this.emit("partial", text);
    if (text && message.is_final) this.parts.push(text);
    if (message.speech_final) this.finishUtterance();
  }
  finishUtterance() {
    const text = this.parts.join(" ");
    this.parts = [];
    if (text)
      void this.respond(text).catch(() => {
        if (!this.closed) this.emit("error", new Error("Réponse vocale échouée"));
      });
  }
  interrupt(notify = true) {
    if (notify) clearTimeout(this.greetingTimer);
    this.generation++;
    this.controller?.abort();
    this.ttsGeneration = null;
    if (this.ttsWaiter) {
      this.ttsWaiter.resolve();
      this.ttsWaiter = null;
    }
    if (this.tts?.readyState === WebSocket.OPEN) {
      this.tts.send(JSON.stringify({ type: "Clear" }));
    } else if (this.tts?.readyState !== WebSocket.CONNECTING) {
      this.tts?.terminate?.();
      this.tts = null;
    }
    for (const resolve of this.functionWaiters.values()) resolve("Interrompu");
    this.functionWaiters.clear();
    this.pendingAction = null;
    if (notify) this.emit("speechStarted");
  }
  async respond(text) {
    this.interrupt(false);
    const generation = this.generation;
    this.controller = new AbortController();
    const signal = this.controller.signal;
    this.emit("text", "user", text);
    this.emit("thinking");
    const started = Date.now();
    const prompt =
      this.settings.agent.think.prompt.replace(
        "Ne prétends jamais réserver, envoyer une confirmation, créer un ticket ou consulter une commande : seuls transfer_to_human et end_call sont disponibles.",
        "Ne prétends jamais réserver, envoyer une confirmation ni créer un ticket : ces outils restent absents.",
      ) +
      "\nLes outils catalogue, pages, stock, commande et rappel sont disponibles. N'appelle un outil que si la demande a réellement besoin d'une donnée ou d'une action externe ; pour une salutation, une confirmation ou une information déjà présente dans le contexte, réponds immédiatement. Utilise les résultats d'outils exclusivement pour les faits vérifiés. Vérifie l'identité avant une commande ; ne demande aucune donnée bancaire. Compare au maximum trois produits. Ne prononce aucun raisonnement interne.";
    const messages = [
      { role: "system", content: prompt },
      ...this.history
        .flat()
        .slice(-12)
        .filter((x) => x.role === "user" || x.role === "assistant"),
      { role: "user", content: text },
    ];
    let answer;
    const llmDeadline = Date.now() + (this.cfg.openrouterTimeoutMs ?? 3500);
    for (let round = 0; round < 3; round++) {
      const remaining = llmDeadline - Date.now();
      if (remaining <= 0) {
        answer = { content: LOCAL_REPLY };
        break;
      }
      answer = await complete(
        { ...this.cfg, openrouterTimeoutMs: remaining },
        messages,
        this.tools,
        signal,
        this.fetcher,
      );
      if (signal.aborted) return;
      if (!answer.tool_calls?.length) break;
      messages.push({ role: "assistant", content: answer.content, tool_calls: answer.tool_calls });
      for (const tool of answer.tool_calls) {
        if (signal.aborted) return;
        let args, result;
        try {
          args = JSON.parse(tool.function.arguments || "{}");
        } catch {
          result = { error: "Arguments invalides" };
        }
        if (!result) {
          if (tool.function.name === "transfer_call" || tool.function.name === "end_call") {
            // Actions run after spoken confirmation, never in the middle of generation.
            this.pendingAction = { name: tool.function.name, args, id: tool.id, generation };
            result = {
              pending: true,
              instruction:
                "Prononce brièvement le message de transfert ou d'au revoir ; l'action suivra.",
            };
          } else {
            try {
              result = (await this.executeTool?.(tool.function.name, args, signal)) ?? {
                error: "Outil indisponible",
              };
            } catch {
              result = { error: "Outil indisponible" };
            }
          }
        }
        messages.push({
          role: "tool",
          tool_call_id: tool.id,
          content: JSON.stringify(result).slice(0, 10000),
        });
      }
    }
    if (signal.aborted || generation !== this.generation) return;
    const reply = answer?.tool_calls?.length ? LOCAL_REPLY : vocalText(answer?.content);
    this.history.push([
      { role: "user", content: text },
      { role: "assistant", content: reply },
    ]);
    this.history = this.history.slice(-6);
    this.emit("latency", { total_latency: (Date.now() - started) / 1000 });
    await this.speak(reply, generation);
    const action = this.pendingAction;
    this.pendingAction = null;
    if (action?.generation === this.generation && !this.closed) {
      this.emit(
        "functionCall",
        action.name === "transfer_call" ? "transfer_to_human" : "end_call",
        action.id,
        action.args,
      );
      this.emit("audioDone");
    }
  }
  async ensureTts() {
    if (this.tts?.readyState === WebSocket.OPEN) return this.tts;
    if (this.ttsReady) return this.ttsReady;
    const model = this.cfg.deepgramTtsModel || this.settings.agent.speak.provider.model;
    const query = new URLSearchParams({ model, encoding: "mulaw", sample_rate: "8000" });
    const ws = this.wsFactory(`wss://api.deepgram.com/v1/speak?${query}`, {
      headers: { Authorization: `Token ${this.cfg.deepgramApiKey}` },
    });
    this.tts = ws;
    this.ttsReady = new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        ws.terminate();
        if (!settled) {
          settled = true;
          reject(new Error("TTS : délai de connexion dépassé"));
        }
      }, 8000);
      ws.once("open", () => {
        clearTimeout(timer);
        if (settled) return;
        settled = true;
        this.cfg.onServiceStatus?.("deepgram", true);
        resolve(ws);
      });
      ws.on("message", (data, binary) => {
        if (binary) {
          if (!this.closed && this.ttsGeneration === this.generation) this.emit("audio", data);
          return;
        }
        let msg;
        try {
          msg = JSON.parse(data.toString());
        } catch {
          return;
        }
        if (msg.type === "Flushed") {
          if (this.ttsGeneration === this.generation) this.emit("audioDone");
          this.ttsWaiter?.resolve();
          this.ttsWaiter = null;
          this.ttsGeneration = null;
        } else if (msg.type === "Cleared") {
          this.ttsWaiter?.resolve();
          this.ttsWaiter = null;
          this.ttsGeneration = null;
        } else if (msg.type === "Error") {
          this.ttsWaiter?.reject(new Error("TTS refusé"));
          this.ttsWaiter = null;
          this.ttsGeneration = null;
        }
      });
      ws.on("error", () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error("Connexion TTS échouée"));
        }
        this.ttsWaiter?.reject(new Error("Connexion TTS échouée"));
        this.ttsWaiter = null;
        if (this.tts === ws) this.tts = null;
      });
      ws.on("close", () => {
        clearTimeout(timer);
        if (!settled) {
          settled = true;
          reject(new Error("TTS fermé avant ouverture"));
        }
        this.ttsWaiter?.reject(new Error("TTS fermé prématurément"));
        this.ttsWaiter = null;
        if (this.tts === ws) this.tts = null;
      });
    }).finally(() => {
      this.ttsReady = null;
    });
    return this.ttsReady;
  }
  async speak(text, generation = this.generation) {
    if (this.closed || generation !== this.generation) return;
    const ws = await this.ensureTts();
    if (this.closed || generation !== this.generation || ws.readyState !== WebSocket.OPEN) return;
    this.emit("text", "assistant", text);
    this.ttsGeneration = generation;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (this.ttsWaiter?.generation === generation) this.ttsWaiter = null;
        reject(new Error("TTS : délai dépassé"));
      }, 12000);
      this.ttsWaiter = {
        generation,
        resolve: () => {
          clearTimeout(timer);
          resolve();
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      };
      ws.send(JSON.stringify({ type: "Speak", text }));
      ws.send(JSON.stringify({ type: "Flush" }));
    });
  }
  sendFunctionResponse(id, output) {
    const resolve = this.functionWaiters.get(id);
    resolve?.(output);
    this.functionWaiters.delete(id);
  }
  injectAgentMessage(content) {
    return this.speak(content).catch(() => this.emit("error", new Error("TTS échoué")));
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.greetingTimer);
    clearInterval(this.keepAlive);
    this.interrupt();
    this.stt?.close();
    if (this.tts?.readyState === WebSocket.OPEN)
      this.tts.send(JSON.stringify({ type: "Close" }));
    this.tts?.close?.();
    this.tts = null;
  }
}
