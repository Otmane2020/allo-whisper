import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Loader2, PhoneCall, Send, Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { askAssistant } from "@/lib/ai.functions";
import { requestOnboardingCourtesyCall } from "@/lib/gateway.functions";
import { listStores, readStoreResource, type StoreRow } from "@/lib/stores.functions";

export const Route = createFileRoute("/dashboard/assistant")({
  head: () => ({
    meta: [
      { title: "Assistant IA — Espace client AlloClient" },
      {
        name: "description",
        content:
          "Posez une question à l'agent : il lit les commandes, produits et pages de la boutique connectée pour répondre.",
      },
      { property: "og:title", content: "Assistant IA — Espace client AlloClient" },
      {
        property: "og:description",
        content: "L'agent AlloClient répond à partir des données réelles de votre boutique.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: AssistantPage,
});

type Message = { role: "user" | "agent"; text: string; model?: string };

const suggestions = [
  "Où en est la dernière commande passée ?",
  "Quels produits sont en rupture ?",
  "Que dit la page des conditions de retour ?",
];

function AssistantPage() {
  const load = useServerFn(listStores);
  const read = useServerFn(readStoreResource);
  const ask = useServerFn(askAssistant);
  const runOnboardingCall = useServerFn(requestOnboardingCourtesyCall);

  const [stores, setStores] = useState<StoreRow[]>([]);
  const [storeId, setStoreId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [onboardingPhone, setOnboardingPhone] = useState("");
  const [onboardingCalling, setOnboardingCalling] = useState(false);
  const [onboardingResult, setOnboardingResult] = useState<{ ok: boolean; message: string } | null>(
    null,
  );

  const requestOnboardingCall = async () => {
    if (onboardingCalling || onboardingPhone.trim().length < 6) return;
    setOnboardingCalling(true);
    setOnboardingResult(null);
    try {
      const result = await runOnboardingCall({ data: { phone: onboardingPhone } });
      setOnboardingResult(result);
    } catch {
      setOnboardingResult({
        ok: false,
        message: "Impossible de lancer l'appel pour le moment. Réessayez dans quelques instants.",
      });
    } finally {
      setOnboardingCalling(false);
    }
  };

  useEffect(() => {
    load({})
      .then((rows) => {
        setStores(rows);
        setStoreId(rows[0]?.id ?? null);
      })
      .catch(() => toast.error("Impossible de charger vos boutiques."));
  }, [load]);

  const buildContext = useCallback(async () => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return "";
    const parts: string[] = [`Boutique : ${store.name} (${store.platform}, ${store.domain}).`];

    const wanted = [
      store.access_orders ? ("orders" as const) : null,
      store.access_products ? ("products" as const) : null,
      store.access_pages ? ("pages" as const) : null,
    ].filter((v): v is "orders" | "products" | "pages" => v !== null);

    for (const resource of wanted) {
      try {
        const result = await read({ data: { id: store.id, resource } });
        if (result.ok && result.items.length > 0) {
          parts.push(
            `${resource} :\n${result.items
              .slice(0, 15)
              .map((item) => `- ${item.title} | ${item.subtitle} | ${item.detail}`)
              .join("\n")}`,
          );
        }
      } catch {
        // ressource indisponible : on continue avec le reste
      }
    }

    return parts.join("\n\n");
  }, [read, storeId, stores]);

  const send = async (text: string) => {
    if (!text.trim() || busy) return;
    setMessages((prev) => [...prev, { role: "user", text }]);
    setQuestion("");
    setBusy(true);
    try {
      const context = await buildContext();
      const result = await ask({ data: { question: text, context } });
      if (!result.ok) {
        toast.error(result.message || "L'assistant est indisponible.");
        setMessages((prev) => [
          ...prev,
          {
            role: "agent",
            text: "Je n'ai pas pu répondre pour le moment. Réessayez dans un instant.",
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "agent", text: result.answer, model: result.model },
        ]);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur de l'assistant.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Assistant IA</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Il lit les commandes, produits et pages autorisés de votre boutique pour répondre comme
            au téléphone.
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0">
          <Sparkles className="mr-1 h-3.5 w-3.5" /> En direct
        </Badge>
      </header>

      <section className="mt-6 rounded-2xl border bg-card p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <PhoneCall className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-semibold">
              Recevoir un appel de découverte de Léa
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Léa vous appelle pour faire connaissance, comprendre votre activité et vous expliquer
              comment bien configurer votre agent (horaires, transferts, connexion boutique). Ce
              n'est pas un appel commercial ni un appel client.
            </p>
          </div>
        </div>

        <div className="mt-5 flex max-w-xl flex-col gap-3 sm:flex-row">
          <Input
            type="tel"
            value={onboardingPhone}
            onChange={(event) => setOnboardingPhone(event.target.value)}
            placeholder="06 12 34 56 78"
            className="h-11 sm:flex-1"
          />
          <Button
            className="h-11"
            onClick={() => void requestOnboardingCall()}
            disabled={onboardingCalling || onboardingPhone.trim().length < 6}
          >
            <PhoneCall className="mr-2 h-4 w-4" />
            {onboardingCalling ? "Appel en cours…" : "Être appelé par Léa"}
          </Button>
        </div>

        {onboardingResult ? (
          <p
            className={cn(
              "mt-3 text-sm",
              onboardingResult.ok ? "text-emerald-600" : "text-destructive",
            )}
          >
            {onboardingResult.message}
          </p>
        ) : null}
      </section>

      {stores.length > 1 ? (
        <div className="mt-5 flex flex-wrap gap-2">
          {stores.map((store) => (
            <button
              key={store.id}
              type="button"
              onClick={() => setStoreId(store.id)}
              className={cn(
                "rounded-lg border px-3 py-1.5 text-sm",
                storeId === store.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "text-muted-foreground",
              )}
            >
              {store.name}
            </button>
          ))}
        </div>
      ) : null}

      {stores.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          Aucune boutique connectée : l'assistant répondra de façon générale. Ajoutez Shopify,
          WooCommerce ou PrestaShop dans la rubrique Intégrations pour qu'il lise vos vraies
          commandes.
        </p>
      ) : null}

      <div className="mt-6 space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-2xl border bg-card p-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <Bot className="h-4 w-4 text-primary" /> Essayez une question
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {suggestions.map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant="secondary"
                  onClick={() => void send(item)}
                  disabled={busy}
                >
                  {item}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div
              key={`${message.role}-${index}`}
              className={cn(
                "max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-3 text-sm",
                message.role === "user"
                  ? "ml-auto bg-primary text-primary-foreground"
                  : "bg-card border",
              )}
            >
              {message.text}
              {message.model ? (
                <span className="mt-2 block text-[11px] opacity-60">
                  Réponse générée par {message.model}
                </span>
              ) : null}
            </div>
          ))
        )}
        {busy ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> L'agent consulte votre boutique…
          </div>
        ) : null}
      </div>

      <form
        className="mt-6 flex gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          void send(question);
        }}
      >
        <Input
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Posez votre question, par exemple : où est la commande de Madame Leroy ?"
        />
        <Button type="submit" disabled={busy || !question.trim()}>
          <Send className="h-4 w-4" />
          <span className="sr-only">Envoyer</span>
        </Button>
      </form>
    </div>
  );
}
