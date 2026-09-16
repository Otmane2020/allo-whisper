import { createFileRoute } from "@tanstack/react-router";
import { Copy, Plug, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { StoreConnections } from "@/components/dashboard/store-connections";
import { Badge } from "@/components/ui/badge";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { type Integration, integrations as seedIntegrations } from "@/lib/demo-data";

export const Route = createFileRoute("/dashboard/integrations")({
  head: () => ({
    meta: [
      { title: "Intégrations — Espace client AlloClient" },
      {
        name: "description",
        content: "Activez l'agenda, le CRM, les SMS de confirmation et les webhooks utilisés par votre agent vocal.",
      },
      { property: "og:title", content: "Intégrations — Espace client AlloClient" },
      { property: "og:description", content: "Connectez AlloClient à vos outils agenda, CRM et messagerie." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: IntegrationsPage,
});

const categories = ["Agenda", "CRM", "Messagerie", "Développeur"] as const;

function IntegrationsPage() {
  const [items, setItems] = useState<Integration[]>(seedIntegrations);
  const [webhookUrl, setWebhookUrl] = useState("https://exemple.fr/hooks/alloclient");
  const [apiKey, setApiKey] = useState("ac_demo_8f42b1c9e7");

  const toggle = (id: string) => {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        toast.success(`${item.name} ${item.connected ? "déconnecté" : "connecté"} (démonstration).`);
        return { ...item, connected: !item.connected };
      }),
    );
  };

  const connectedCount = items.filter((i) => i.connected).length;

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold sm:text-3xl">Intégrations</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {connectedCount} connexion{connectedCount > 1 ? "s" : ""} active{connectedCount > 1 ? "s" : ""} sur {items.length}
          </p>
        </div>
        <Badge variant="secondary" className="shrink-0">
          <Plug className="mr-1 h-3.5 w-3.5" /> Démonstration
        </Badge>
      </header>

      <div className="mt-6">
        <StoreConnections />
      </div>

      {categories.map((category) => (

        <section key={category} className="mt-6">
          <h2 className="font-display text-lg font-semibold">{category}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {items
              .filter((item) => item.category === category)
              .map((item) => (
                <div
                  key={item.id}
                  className={cn(
                    "rounded-2xl border bg-card p-4 shadow-sm transition-colors",
                    item.connected && "border-primary/40",
                  )}
                >
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                    <p className="min-w-0 truncate font-medium">{item.name}</p>
                    <Switch
                      checked={item.connected}
                      onCheckedChange={() => toggle(item.id)}
                      aria-label={`Activer ${item.name}`}
                      className="shrink-0"
                    />
                  </div>
                  <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>
                  <p className={cn("mt-3 text-xs font-medium", item.connected ? "text-primary" : "text-muted-foreground")}>
                    {item.connected ? "Connecté" : "Non connecté"}
                  </p>
                </div>
              ))}
          </div>
        </section>
      ))}

      <section className="mt-8 rounded-2xl border bg-card p-5 shadow-sm">
        <h2 className="font-display text-lg font-semibold">Accès développeur</h2>
        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="webhook" className="text-sm font-medium">
              URL de webhook
            </label>
            <div className="mt-1.5 flex gap-2">
              <Input id="webhook" value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} />
              <Button variant="outline" onClick={() => toast.success("Appel de test envoyé à votre URL (démonstration).")}>
                Tester
              </Button>
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              Chaque appel terminé y est envoyé avec son résumé et sa transcription.
            </p>
          </div>

          <div>
            <label htmlFor="apikey" className="text-sm font-medium">
              Clé API
            </label>
            <div className="mt-1.5 flex gap-2">
              <Input id="apikey" value={apiKey} readOnly className="font-mono text-sm" />
              <Button
                variant="outline"
                onClick={() => toast.success("Clé API copiée (démonstration).")}
                aria-label="Copier la clé API"
              >
                <Copy className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setApiKey(`ac_demo_${Math.random().toString(16).slice(2, 12)}`);
                  toast.success("Nouvelle clé générée (démonstration).");
                }}
                aria-label="Régénérer la clé API"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
