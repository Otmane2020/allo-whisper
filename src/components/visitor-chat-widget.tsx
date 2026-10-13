import { Link, useRouterState } from "@tanstack/react-router";
import { ArrowUpRight, Bot, Loader2, MessageCircle, Send, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChatMarkdown } from "@/components/chat-markdown";

type ChatItem = { id: number; role: "user" | "assistant"; content: string; streaming?: boolean };
type ChatResponse = { ok: boolean; answer?: string; message?: string };

const INTRO =
  "Bonjour ! 👋 Je suis le conseiller virtuel AlloClient. Je peux vous expliquer les forfaits, la téléphonie et vous aider à choisir votre agent IA. Que souhaitez-vous savoir ?";

const SUGGESTIONS = [
  "Quel forfait choisir pour mon entreprise ?",
  "Comment fonctionne le numéro OVH ?",
  "Puis-je garder mon numéro actuel ?",
];

export function VisitorChatWidget() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [items, setItems] = useState<ChatItem[]>([{ id: 0, role: "assistant", content: INTRO }]);
  const counter = useRef(1);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const pendingRef = useRef(false);

  useEffect(() => {
    if (open) inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items, sending, open]);

  useEffect(() => {
    if (!open) return;
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [open]);

  // The blog is an editorial reading experience: no commercial floating chat.
  if (/^\/blog(?:\/|$)/i.test(pathname) || pathname.startsWith("/api/")) return null;

  async function sendMessage(proposed?: string) {
    const text = (proposed ?? draft).trim().slice(0, 1200);
    if (!text || pendingRef.current) return;
    pendingRef.current = true;
    setSending(true);
    setDraft("");
    const userItem: ChatItem = { id: counter.current++, role: "user", content: text };
    const conversation = [...items, userItem];
    setItems(conversation);

    const replyId = counter.current++;
    let started = false;
    try {
      const response = await fetch("/api/public/sales-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page: pathname,
          stream: true,
          messages: conversation.slice(-10).map(({ role, content }) => ({ role, content: content.slice(0, 1200) })),
        }),
      });
      const type = response.headers.get("content-type") ?? "";
      if (!response.ok || !response.body || type.includes("application/json")) {
        const data = (await response.json().catch(() => ({}))) as ChatResponse;
        throw new Error(data.message || "Une erreur est survenue. Merci de réessayer.");
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let received = "";
      let shown = 0;
      let done = false;
      // Typing effect: reveal received text progressively, a few characters per frame.
      const tick = () => {
        if (shown < received.length) {
          const step = Math.max(2, Math.ceil((received.length - shown) / 12));
          shown = Math.min(received.length, shown + step);
          const visible = received.slice(0, shown);
          if (!started) {
            started = true;
            setSending(false);
            setItems((prev) => [...prev, { id: replyId, role: "assistant", content: visible, streaming: true }]);
          } else {
            setItems((prev) => prev.map((it) => (it.id === replyId ? { ...it, content: visible } : it)));
          }
        }
        if (!done || shown < received.length) requestAnimationFrame(tick);
        else setItems((prev) => prev.map((it) => (it.id === replyId ? { ...it, streaming: false } : it)));
      };
      requestAnimationFrame(tick);
      for (;;) {
        const chunk = await reader.read();
        if (chunk.done) break;
        received += decoder.decode(chunk.value, { stream: true });
      }
      done = true;
      if (!received.trim()) throw new Error("Je ne peux pas répondre en ce moment. Réessayez dans un instant.");
    } catch (error) {
      setItems((prev) => [...prev, {
        id: counter.current++,
        role: "assistant",
        content: error instanceof Error ? error.message :
          "Je ne peux pas répondre en ce moment. Vous pouvez consulter les tarifs ou demander une démo.",
      }]);
    } finally {
      pendingRef.current = false;
      setSending(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage();
  }

  return (
    <div className="fixed bottom-4 right-3 z-[90] flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {open ? (
        <section
          role="dialog"
          aria-label="Conseiller virtuel AlloClient"
          className="flex h-[min(640px,calc(100dvh-108px))] w-[calc(100vw-24px)] max-w-[405px] flex-col overflow-hidden rounded-[24px] border border-slate-200 bg-white text-slate-900 shadow-[0_20px_80px_rgba(15,23,42,0.22)]"
        >
          <header className="flex shrink-0 items-center justify-between gap-3 bg-slate-950 px-4 py-4 text-white">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/15 text-emerald-300">
                <Bot className="size-6" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold">Conseiller AlloClient</h2>
                <p className="flex items-center gap-1.5 text-xs text-slate-300">
                  <span className="inline-block size-1.5 rounded-full bg-emerald-400" />
                  Assistant IA · Informations et tarifs
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fermer le conseiller"
              className="grid size-9 shrink-0 place-items-center rounded-full text-slate-200 hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white"
            >
              <X className="size-5" />
            </button>
          </header>

          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-4" role="log" aria-label="Conversation">
            {items.map((item) => (
              <div key={item.id} className={`flex ${item.role === "user" ? "justify-end" : "justify-start"}`}>
                {item.role === "assistant" ? (
                  <span className="mr-2 mt-1 grid size-7 shrink-0 place-items-center rounded-full bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm">
                    <Bot className="size-4" />
                  </span>
                ) : null}
                <div className={`max-w-[85%] break-words rounded-2xl px-3.5 py-3 text-[13px] leading-[1.55] shadow-sm ${
                  item.role === "user"
                    ? "whitespace-pre-wrap rounded-br-sm bg-gradient-to-br from-emerald-600 to-emerald-800 text-white"
                    : "rounded-tl-sm border border-slate-200/80 bg-white text-slate-700"
                }`}>
                  {item.role === "assistant" ? <ChatMarkdown content={item.content} /> : item.content}
                  {item.streaming ? <span className="ml-0.5 inline-block h-3.5 w-1.5 animate-pulse rounded-sm bg-emerald-600 align-middle" /> : null}
                </div>
              </div>
            ))}
            {items.length === 1 ? (
              <div className="mt-1 flex flex-col items-start gap-2">
                <p className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                  <Sparkles className="size-3.5" />
                  Questions fréquentes
                </p>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={sending}
                    className="rounded-xl border border-emerald-100 bg-white px-3 py-2 text-left text-xs font-medium text-emerald-800 transition hover:border-emerald-400 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            ) : null}
            {sending ? (
              <div className="ml-9 flex items-center gap-1.5 self-start rounded-2xl rounded-tl-sm border border-slate-200/80 bg-white px-4 py-3.5 shadow-sm" role="status" aria-label="Le conseiller écrit">
                {[0, 150, 300].map((d) => (
                  <span key={d} className="size-2 animate-bounce rounded-full bg-emerald-500" style={{ animationDelay: `${d}ms` }} />
                ))}
              </div>
            ) : null}
            <div ref={bottomRef} />
          </div>

          <div className="shrink-0 border-t border-slate-100 bg-white p-3">
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <Link to="/choisir" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100">
                Créer mon agent <ArrowUpRight className="size-3" />
              </Link>
              <a href="/#tarifs" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200">
                Voir les tarifs
              </a>
              <Link to="/demo" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-200">
                Démo
              </Link>
            </div>
            <form onSubmit={handleSubmit} className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-2 focus-within:border-emerald-500">
              <textarea
                ref={inputRef}
                value={draft}
                onChange={(event) => setDraft(event.target.value.slice(0, 1200))}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    void sendMessage();
                  }
                }}
                placeholder="Posez votre question…"
                rows={2}
                maxLength={1200}
                aria-label="Votre question pour le conseiller"
                className="max-h-28 min-h-10 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13px] text-slate-900 outline-none placeholder:text-slate-400"
              />
              <button
                type="submit"
                aria-label="Envoyer votre question"
                disabled={!draft.trim() || sending}
                className="grid size-10 shrink-0 place-items-center rounded-xl bg-emerald-700 text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
              </button>
            </form>
            <p className="mt-2 text-center text-[10px] leading-4 text-slate-400">
              Conseiller IA automatisé · Ne partagez pas de données personnelles sensibles.
            </p>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? "Fermer le chat AlloClient" : "Discuter avec le conseiller IA AlloClient"}
        aria-expanded={open}
        className="group inline-flex min-h-14 items-center gap-2.5 rounded-full bg-slate-950 px-4 py-3 text-sm font-semibold text-white shadow-[0_12px_38px_rgba(15,23,42,0.28)] transition hover:-translate-y-0.5 hover:bg-emerald-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
      >
        {open ? <X className="size-5" /> : <MessageCircle className="size-5 text-emerald-300" />}
        <span>{open ? "Fermer" : "Besoin d'un conseil ?"}</span>
      </button>
    </div>
  );
}
